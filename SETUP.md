# ConsentGuard - Quick Setup Guide

## Installation Steps

1. **Open Chrome Extensions**
   - Go to `chrome://extensions/`
   - Or: Menu → Extensions → Manage Extensions

2. **Enable Developer Mode**
   - Toggle the switch in the top-right corner

3. **Load Extension**
   - Click "Load unpacked"
   - Select the `ConsentGuard` folder
   - Extension should appear in your list

4. **Pin Extension** (Optional)
   - Click the puzzle icon (🧩) in toolbar
   - Find ConsentGuard and pin it

## Testing

1. Visit a privacy policy page, for example:
   - https://www.google.com/policies/privacy/
   - https://www.facebook.com/privacy/explanation
   - https://www.apple.com/privacy/

2. Click the ConsentGuard icon in your toolbar

3. View the analysis results

4. Click "Highlight Risks on Page" to see risky sentences highlighted

## Troubleshooting

**Extension not working?**
- Make sure Developer Mode is enabled
- Check browser console for errors (F12)
- Reload the extension in `chrome://extensions/`

**No analysis shown?**
- Make sure you're on a privacy policy/terms page
- The page must contain policy-related content
- Try refreshing the page

**Highlights not appearing?**
- Click "Highlight Risks on Page" button in popup
- Some pages may have complex DOM structures that make highlighting difficult

**Icons not showing?**
- Make sure the `icons/` folder contains:
  - icon16.png
  - icon48.png
  - icon128.png
- You can use placeholder images if needed

## File Checklist

Ensure these files exist:
- ✅ manifest.json
- ✅ background.js
- ✅ content.js
- ✅ analyzer.js
- ✅ popup.html
- ✅ popup.js
- ✅ popup.css
- ✅ icons/icon16.png
- ✅ icons/icon48.png
- ✅ icons/icon128.png
- ✅ README.md

## Next Steps

- Read the full README.md for detailed documentation
- Customize risk categories in `analyzer.js` if needed
- Test on various privacy policy pages
- Export reports to see the analysis format

