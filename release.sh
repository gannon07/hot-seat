#!/bin/sh
# Run before every push. Stamps a new version so browsers load the new files at once and open games offer the update.
cd "$(dirname "$0")" && sed -i -E "s/(\?v=|HSV = ')[0-9]{12}/\1$(date -u +%Y%m%d%H%M)/g" index.html && grep -o "HSV = '[0-9]*'" index.html
