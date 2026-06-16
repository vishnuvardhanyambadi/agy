import re
import requests
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template
from bs4 import BeautifulSoup

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def fetch_and_parse_feed():
    try:
        # Fetch the feed with a User-Agent to avoid issues
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36"
        }
        response = requests.get(FEED_URL, headers=headers, timeout=15)
        response.raise_for_status()
        
        # Parse the Atom feed
        # Atom feed namespace: http://www.w3.org/2005/Atom
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        root = ET.fromstring(response.content)
        
        releases = []
        
        for entry in root.findall('atom:entry', ns):
            date_str = entry.find('atom:title', ns).text
            updated_str = entry.find('atom:updated', ns).text
            
            link_elem = entry.find('atom:link[@rel="alternate"]', ns)
            link_url = link_elem.attrib['href'] if link_elem is not None else "https://cloud.google.com/bigquery/docs/release-notes"
            
            id_str = entry.find('atom:id', ns).text
            
            content_elem = entry.find('atom:content', ns)
            if content_elem is None or not content_elem.text:
                continue
                
            content_html = content_elem.text
            
            # Parse the HTML content using BeautifulSoup
            soup = BeautifulSoup(content_html, 'html.parser')
            
            current_type = None
            current_nodes = []
            
            # Helper to compile clean text from HTML node list
            def build_plain_text(nodes):
                html_text = "".join(str(n) for n in nodes).strip()
                # strip html tags for clean text, but keep spacing
                temp_soup = BeautifulSoup(html_text, 'html.parser')
                return temp_soup.get_text()

            # Iterate through child nodes to extract elements for each <h3> section
            for child in soup.contents:
                # NavigableString doesn't have child.name
                name = getattr(child, 'name', None)
                
                if name == 'h3':
                    # Save the previous block if we have one
                    if current_type and current_nodes:
                        releases.append({
                            "date": date_str,
                            "updated": updated_str,
                            "link": link_url,
                            "id": id_str,
                            "type": current_type,
                            "content_html": "".join(str(n) for n in current_nodes).strip(),
                            "content_text": build_plain_text(current_nodes)
                        })
                    current_type = child.get_text().strip()
                    current_nodes = []
                else:
                    if current_type is not None:
                        current_nodes.append(child)
            
            # Save the final block of the entry
            if current_type and current_nodes:
                releases.append({
                    "date": date_str,
                    "updated": updated_str,
                    "link": link_url,
                    "id": id_str,
                    "type": current_type,
                    "content_html": "".join(str(n) for n in current_nodes).strip(),
                    "content_text": build_plain_text(current_nodes)
                })
                
        return releases, None
    except Exception as e:
        return [], str(e)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    releases, error = fetch_and_parse_feed()
    if error:
        return jsonify({"success": False, "error": error}), 500
    return jsonify({"success": True, "releases": releases})

if __name__ == '__main__':
    app.run(debug=True, port=5000)
