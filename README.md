# ConsentGuard 🛡️

**A Chrome browser extension that analyzes privacy policies in real-time to help users understand what data they are agreeing to.**

ConsentGuard uses a hybrid approach combining rule-based keyword detection and lightweight NLP to identify risky clauses in privacy policies and assign a risk score (0-100). All analysis is performed locally on your device - no data is ever sent to external servers.

## Features

### Core Functionality
- ✅ **Automatic Detection**: Detects when you're viewing a privacy policy or terms & conditions page
- ✅ **Real-time Analysis**: Extracts and analyzes policy text from the webpage
- ✅ **Risk Scoring**: Assigns a risk score (0-100) with three levels:
  - **Low Risk** (0-30): Relatively safe policy
  - **Medium Risk** (31-60): Review carefully
  - **High Risk** (61-100): Significant concerns detected
- ✅ **Risky Clause Detection**: Identifies and tags:
  - Data sharing with third parties
  - Advertising & tracking usage
  - Location, camera, microphone access
  - Indefinite data retention
  - Data sale or transfer
  - Biometric data collection
  - Limited opt-out options

### User Interface
- 🎨 **Modern Popup UI**: Clean, intuitive interface showing:
  - Visual risk score meter
  - List of detected risky clauses with severity indicators
  - Human-readable explanations (no legal jargon)
- 🔍 **Page Highlighting**: Highlights risky sentences directly on the webpage
- 📊 **Policy Change Detection**: Alerts you if a policy has changed since your last visit
- 📥 **Report Export**: Export detailed privacy reports (text format)

### Privacy & Ethics
- 🔒 **Fully Client-Side**: All analysis happens locally in your browser
- 🚫 **No External APIs**: No data sent to servers
- 💾 **Local Storage**: Analysis results stored locally using Chrome's storage API
- ⚖️ **Ethical Design**: Transparent, privacy-respecting implementation

## Installation

### Method 1: Load Unpacked Extension (Development)

1. **Download/Clone** this repository to your computer
   ```
   git clone <repository-url>
   cd ConsentGuard
   ```

2. **Open Chrome Extensions Page**
   - Open Google Chrome
   - Navigate to `chrome://extensions/`
   - Or: Menu (⋮) → Extensions → Manage Extensions

3. **Enable Developer Mode**
   - Toggle the "Developer mode" switch in the top-right corner

4. **Load the Extension**
   - Click "Load unpacked"
   - Select the `ConsentGuard` folder (the folder containing `manifest.json`)
   - The extension should now appear in your extensions list

5. **Pin the Extension** (Optional)
   - Click the puzzle piece icon (🧩) in Chrome's toolbar
   - Find ConsentGuard and click the pin icon to keep it visible

### Method 2: Package for Distribution (Future)

For production distribution, you would:
1. Package the extension (Chrome Web Store Developer Dashboard)
2. Submit for review
3. Users install from Chrome Web Store

## Usage

### Basic Usage

1. **Navigate to a Privacy Policy**
   - Visit any website's privacy policy or terms & conditions page
   - ConsentGuard automatically detects policy pages

2. **Open ConsentGuard**
   - Click the ConsentGuard icon in your Chrome toolbar
   - The popup will show the analysis results

3. **Review the Analysis**
   - Check the **Risk Score** (0-100) and risk level
   - Review the list of **Detected Risks**
   - Read the highlighted clauses on the page

4. **Highlight Risks on Page**
   - Click "🔍 Highlight Risks on Page" in the popup
   - Risky sentences will be highlighted with color-coded borders:
     - 🔴 **Red**: High severity risks
     - 🟠 **Orange**: Medium severity risks
     - 🟡 **Yellow**: Low severity risks

5. **Export Report**
   - Click "📥 Export Report" to download a detailed text report
   - Reports include risk score, detected clauses, and recommendations

### Understanding Risk Scores

- **0-30 (Low Risk)**: The policy appears relatively safe with minimal risky clauses detected
- **31-60 (Medium Risk)**: Some concerning clauses detected. Review highlighted sections carefully
- **61-100 (High Risk)**: Multiple significant risks detected. Exercise caution before agreeing

### Detected Risk Categories

ConsentGuard identifies the following risk categories:

1. **Data Sharing with Third Parties** (High Severity)
   - Detects mentions of sharing data with partners, affiliates, vendors, etc.

2. **Advertising & Tracking** (Medium Severity)
   - Identifies advertising, tracking, cookies, analytics usage

3. **Location, Camera, Microphone Access** (Medium Severity)
   - Flags access to sensitive device permissions

4. **Indefinite Data Retention** (High Severity)
   - Detects policies that retain data indefinitely or permanently

5. **Data Sale or Transfer** (High Severity)
   - Identifies policies that sell or transfer user data

6. **Biometric Data Collection** (High Severity)
   - Flags collection of biometric information

7. **Limited Opt-Out Options** (Medium Severity)
   - Detects policies with mandatory data collection

## Technical Details

### Architecture

ConsentGuard follows Chrome Extension Manifest V3 architecture:

- **`manifest.json`**: Extension configuration and permissions
- **`background.js`**: Service worker for coordination and storage
- **`content.js`**: Content script for DOM extraction and highlighting
- **`analyzer.js`**: Core analysis engine with rule-based and NLP logic
- **`popup.html/js/css`**: User interface components

### Analysis Algorithm

The risk scoring algorithm uses a **hybrid approach**:

1. **Rule-Based Detection**:
   - Regex patterns for specific risky phrases
   - Keyword matching for risk categories
   - Pattern matching has higher weight (2 points) than keywords (1 point)

2. **Lightweight NLP**:
   - Sentence-level analysis
   - Keyword clustering and grouping
   - Context-aware scoring

3. **Risk Score Calculation**:
   ```
   Total Risk Score = Sum of (Category Scores)
   Normalized Score = (Total Score / Max Possible Score) × 100
   ```
   
   Each category has a maximum weight:
   - Data Sharing: 20 points
   - Advertising: 15 points
   - Location Access: 15 points
   - Indefinite Retention: 15 points
   - Data Sale: 20 points
   - Biometric Data: 10 points
   - No Opt-Out: 10 points
   
   **Total Maximum**: 105 points → Normalized to 0-100 scale

4. **Positive Indicators**:
   - Good privacy practices reduce the risk score
   - Examples: opt-out options, data deletion rights, encryption mentions

### Data Storage

- Analysis results stored locally using `chrome.storage.local`
- Policy change detection using text hashing
- History of last 50 analyses maintained
- No data transmitted to external servers

### Ethical Considerations

1. **Privacy-First Design**: All processing happens client-side
2. **Transparency**: Clear explanations of risk scoring methodology
3. **User Control**: Users can clear stored data at any time
4. **No Tracking**: Extension does not track user behavior
5. **Open Source**: Code is available for review and audit

## File Structure

```
ConsentGuard/
├── manifest.json          # Extension manifest (Manifest V3)
├── background.js          # Service worker for coordination
├── content.js            # Content script for DOM interaction
├── analyzer.js            # Core analysis engine
├── popup.html             # Popup UI structure
├── popup.js               # Popup logic
├── popup.css              # Popup styles
├── icons/                 # Extension icons
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md              # This file
```

## Development

### Code Structure

- **Modular Design**: Separate files for different concerns
- **ES6+ JavaScript**: Modern JavaScript features
- **Comprehensive Comments**: Code is well-documented for academic review
- **Error Handling**: Graceful error handling throughout

### Testing

To test the extension:

1. Load it in Chrome (see Installation)
2. Visit privacy policy pages:
   - Example: `https://www.google.com/policies/privacy/`
   - Example: `https://www.facebook.com/privacy/explanation`
3. Open the extension popup to view analysis
4. Test highlighting functionality
5. Test report export

### Customization

You can customize the analysis by modifying `analyzer.js`:

- **Add Risk Categories**: Extend `RISK_CATEGORIES` object
- **Adjust Weights**: Modify `weight` values for categories
- **Add Patterns**: Add regex patterns to detect new risks
- **Modify Scoring**: Adjust the normalization formula

## Limitations & Future Improvements

### Current Limitations

- Analysis is based on keyword/pattern matching (not deep semantic understanding)
- May produce false positives or miss nuanced risks
- Highlighting may not always perfectly match sentences
- Works best with English-language policies

### Potential Future Enhancements

- [ ] Support for multiple languages
- [ ] Machine learning model for better accuracy
- [ ] Comparison tool (compare policies across sites)
- [ ] Policy change notifications
- [ ] Integration with privacy-focused search engines
- [ ] Community-contributed risk patterns
- [ ] Browser extension for other browsers (Firefox, Edge)

## Academic Notes

### Risk Scoring Logic

The risk scoring algorithm is designed to be:
- **Transparent**: Clear methodology explained in code comments
- **Explainable**: Each risk is tagged with specific categories and reasons
- **Balanced**: Weights assigned based on privacy impact severity
- **Conservative**: Errs on the side of caution (better to flag potential risks)

### Algorithm Complexity

- **Time Complexity**: O(n × m) where n = number of sentences, m = number of patterns
- **Space Complexity**: O(n) for storing sentences and results
- **Performance**: Optimized for real-time analysis (< 1 second for typical policies)

## License

This project is created for educational/academic purposes. Please ensure compliance with Chrome Web Store policies if distributing publicly.

## Contributing

This is an academic project, but suggestions and improvements are welcome:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## Support

For issues or questions:
- Check the code comments for implementation details
- Review the README for usage instructions
- Ensure you're using Chrome (Manifest V3 support)

## Acknowledgments

Built with privacy-first principles. Designed to empower users to make informed decisions about their data.

---

**Remember**: ConsentGuard is a tool to help you understand privacy policies, but it's not a substitute for reading policies yourself or consulting legal advice when necessary.

**Privacy Note**: All analysis is performed locally. No data leaves your device. 🔒

