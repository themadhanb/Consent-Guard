/**
 * ConsentGuard - Popup Script
 * 
 * Handles the popup UI logic:
 * - Fetches analysis results
 * - Displays risk score and detected clauses
 * - Controls highlighting on the page
 * - Exports reports
 */

let currentAnalysis = null;
let currentTab = null;

/**
 * Initialize popup
 */
async function init() {
  // Get current active tab
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  currentTab = tabs[0];
  
  if (!currentTab) {
    showNoPolicy();
    return;
  }
  
  // Show loading state
  showLoading();
  
  // Request analysis from content script
  try {
    chrome.tabs.sendMessage(
      currentTab.id,
      { action: 'getAnalysis' },
      (response) => {
        if (chrome.runtime.lastError) {
          console.error('ConsentGuard: Error getting analysis', chrome.runtime.lastError);
          // Try to get stored analysis
          getStoredAnalysis();
          return;
        }
        
        if (response && response.analysis) {
          displayAnalysis(response.analysis);
        } else if (response && response.message) {
          showNoPolicy();
        } else {
          // Try to get stored analysis
          getStoredAnalysis();
        }
      }
    );
  } catch (error) {
    console.error('ConsentGuard: Error in init', error);
    getStoredAnalysis();
  }
  
  // Setup event listeners
  setupEventListeners();
}

/**
 * Get stored analysis from background script
 */
async function getStoredAnalysis() {
  try {
    chrome.runtime.sendMessage(
      { action: 'getStoredAnalysis', url: currentTab.url },
      (response) => {
        if (response && response.analysis) {
          displayAnalysis(response.analysis);
        } else {
          showNoPolicy();
        }
      }
    );
  } catch (error) {
    console.error('ConsentGuard: Error getting stored analysis', error);
    showNoPolicy();
  }
}

/**
 * Show loading state
 */
function showLoading() {
  document.getElementById('loading').style.display = 'flex';
  document.getElementById('noPolicy').style.display = 'none';
  document.getElementById('results').style.display = 'none';
}

/**
 * Show no policy page state
 */
function showNoPolicy() {
  document.getElementById('loading').style.display = 'none';
  document.getElementById('noPolicy').style.display = 'block';
  document.getElementById('results').style.display = 'none';
}

/**
 * Display analysis results
 */
function displayAnalysis(analysis) {
  currentAnalysis = analysis;
  
  document.getElementById('loading').style.display = 'none';
  document.getElementById('noPolicy').style.display = 'none';
  document.getElementById('results').style.display = 'block';
  
  // Display risk score
  displayRiskScore(analysis.riskScore, analysis.riskLevel);
  
  // Display policy change alert if applicable
  if (analysis.changed && analysis.previousRiskScore !== undefined) {
    displayPolicyChange(analysis.previousRiskScore, analysis.previousTimestamp);
  }
  
  // Display detected risks
  displayRisks(analysis.clauses || []);
  
  // Display positive indicators
  if (analysis.positiveIndicators && analysis.positiveIndicators.length > 0) {
    displayPositiveIndicators(analysis.positiveIndicators);
  }
}

/**
 * Display risk score and meter
 */
function displayRiskScore(score, level) {
  const scoreElement = document.getElementById('riskScore');
  const levelElement = document.getElementById('riskLevel');
  const messageElement = document.getElementById('riskMessage');
  const meterFill = document.getElementById('meterFill');
  
  scoreElement.textContent = score;
  levelElement.textContent = level.toUpperCase();
  levelElement.className = `risk-badge ${level}`;
  meterFill.className = `meter-fill ${level}`;
  meterFill.style.width = `${score}%`;
  
  // Set risk message
  let message = '';
  if (level === 'high') {
    message = '⚠️ High risk - Review carefully before agreeing';
  } else if (level === 'medium') {
    message = '⚠️ Medium risk - Review highlighted sections';
  } else {
    message = '✓ Low risk - Appears relatively safe';
  }
  messageElement.textContent = message;
}

/**
 * Display policy change alert
 */
function displayPolicyChange(previousScore, previousTimestamp) {
  const alert = document.getElementById('policyChangeAlert');
  const previousScoreSpan = document.getElementById('previousScore');
  
  if (previousTimestamp) {
    const date = new Date(previousTimestamp);
    const dateStr = date.toLocaleDateString();
    previousScoreSpan.textContent = ` Previous score: ${previousScore}/100 (${dateStr})`;
  } else {
    previousScoreSpan.textContent = ` Previous score: ${previousScore}/100`;
  }
  
  alert.style.display = 'block';
}

/**
 * Display detected risks
 */
function displayRisks(clauses) {
  const risksList = document.getElementById('risksList');
  risksList.innerHTML = '';
  
  if (clauses.length === 0) {
    risksList.innerHTML = '<p style="text-align: center; color: #999; padding: 20px;">No specific risks detected.</p>';
    return;
  }
  
  clauses.forEach(clause => {
    const riskItem = document.createElement('div');
    riskItem.className = `risk-item ${clause.severity}`;
    
    riskItem.innerHTML = `
      <div class="risk-category">${clause.categoryName}</div>
      <span class="risk-severity ${clause.severity}">${clause.severity}</span>
      <div class="risk-sentence">"${clause.sentence}"</div>
    `;
    
    risksList.appendChild(riskItem);
  });
}

/**
 * Display positive indicators
 */
function displayPositiveIndicators(indicators) {
  const section = document.getElementById('positiveSection');
  const list = document.getElementById('positiveList');
  
  section.style.display = 'block';
  list.innerHTML = '';
  
  indicators.forEach(indicator => {
    const item = document.createElement('div');
    item.className = 'positive-item';
    item.textContent = `✓ ${indicator.sentence}`;
    list.appendChild(item);
  });
}

/**
 * Setup event listeners
 */
function setupEventListeners() {
  // Highlight risks button
  document.getElementById('highlightBtn').addEventListener('click', () => {
    if (currentTab) {
      chrome.tabs.sendMessage(
        currentTab.id,
        { action: 'highlightRisks' },
        (response) => {
          if (response && response.success) {
            // Update button text
            const btn = document.getElementById('highlightBtn');
            btn.textContent = '✓ Risks Highlighted';
            btn.disabled = true;
            setTimeout(() => {
              btn.textContent = '🔍 Highlight Risks on Page';
              btn.disabled = false;
            }, 2000);
          }
        }
      );
    }
  });
  
  // Clear highlights button
  document.getElementById('clearHighlightsBtn').addEventListener('click', () => {
    if (currentTab) {
      chrome.tabs.sendMessage(
        currentTab.id,
        { action: 'clearHighlights' },
        (response) => {
          if (response && response.success) {
            const btn = document.getElementById('clearHighlightsBtn');
            btn.textContent = '✓ Cleared';
            setTimeout(() => {
              btn.textContent = '🧹 Clear Highlights';
            }, 2000);
          }
        }
      );
    }
  });
  
  // Export report button
  document.getElementById('exportBtn').addEventListener('click', () => {
    exportReport();
  });
}

/**
 * Export privacy report
 */
async function exportReport() {
  if (!currentAnalysis || !currentTab) {
    return;
  }
  
  try {
    chrome.runtime.sendMessage(
      { action: 'exportReport', url: currentTab.url },
      (response) => {
        if (response && response.report) {
          // Create downloadable file
          const report = response.report;
          const reportText = formatReportText(report);
          const reportJson = JSON.stringify(report, null, 2);
          
          // Create download
          downloadFile(reportText, `consentguard-report-${Date.now()}.txt`, 'text/plain');
          // Also offer JSON download
          // downloadFile(reportJson, `consentguard-report-${Date.now()}.json`, 'application/json');
          
          // Show feedback
          const btn = document.getElementById('exportBtn');
          btn.textContent = '✓ Exported';
          setTimeout(() => {
            btn.textContent = '📥 Export Report';
          }, 2000);
        }
      }
    );
  } catch (error) {
    console.error('ConsentGuard: Error exporting report', error);
  }
}

/**
 * Format report as human-readable text
 */
function formatReportText(report) {
  let text = '='.repeat(60) + '\n';
  text += 'CONSENTGUARD PRIVACY POLICY REPORT\n';
  text += '='.repeat(60) + '\n\n';
  
  text += `URL: ${report.url}\n`;
  text += `Analyzed At: ${report.analyzedAt}\n`;
  text += `Risk Score: ${report.riskScore}/100\n`;
  text += `Risk Level: ${report.riskLevel}\n\n`;
  
  text += 'SUMMARY\n';
  text += '-'.repeat(60) + '\n';
  text += `${report.summary}\n\n`;
  
  if (report.detectedRisks && report.detectedRisks.length > 0) {
    text += 'DETECTED RISKS\n';
    text += '-'.repeat(60) + '\n';
    report.detectedRisks.forEach((risk, index) => {
      text += `${index + 1}. [${risk.severity.toUpperCase()}] ${risk.category}\n`;
      text += `   "${risk.description}"\n\n`;
    });
  }
  
  if (report.recommendations && report.recommendations.length > 0) {
    text += 'RECOMMENDATIONS\n';
    text += '-'.repeat(60) + '\n';
    report.recommendations.forEach((rec, index) => {
      text += `${index + 1}. ${rec}\n`;
    });
    text += '\n';
  }
  
  text += '='.repeat(60) + '\n';
  text += 'Generated by ConsentGuard Extension\n';
  text += 'All analysis performed locally. No data sent to servers.\n';
  text += '='.repeat(60) + '\n';
  
  return text;
}

/**
 * Download file
 */
function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Initialize when popup opens
document.addEventListener('DOMContentLoaded', init);

// Listen for analysis updates from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'analysisComplete' && request.analysis) {
    displayAnalysis(request.analysis);
  }
});

