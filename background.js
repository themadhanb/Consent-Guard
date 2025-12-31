/**
 * ConsentGuard - Background Service Worker
 * 
 * This service worker:
 * 1. Coordinates policy analysis
 * 2. Manages local storage of analysis results
 * 3. Detects policy changes
 * 4. Handles communication between content script and popup
 */

// Import analyzer (we'll need to load it as a module or include it)
// For Manifest V3, we'll use importScripts or dynamic import

/**
 * Load analyzer module
 * Note: In Manifest V3, we can use importScripts for ES5 modules
 * or dynamic import for ES6 modules
 */
let analyzer = null;

// Try to load analyzer using importScripts (for ES5 compatibility)
try {
  importScripts('analyzer.js');
  // analyzer.js exports functions to global scope or we'll access them directly
} catch (e) {
  console.error('ConsentGuard: Failed to load analyzer', e);
}

/**
 * Calculate hash of text for change detection
 * Simple hash function for detecting policy changes
 */
function hashText(text) {
  let hash = 0;
  if (text.length === 0) return hash;
  
  // Use first 1000 chars for performance
  const sample = text.substring(0, 1000);
  
  for (let i = 0; i < sample.length; i++) {
    const char = sample.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  
  return hash.toString();
}

/**
 * Analyze privacy policy text
 * Uses the analyzer module to perform analysis
 */
function analyzePolicy(text, url) {
  if (!text || text.length < 100) {
    return {
      riskScore: 0,
      riskLevel: 'low',
      message: 'Insufficient text to analyze',
      clauses: [],
      positiveIndicators: []
    };
  }
  
  // Use analyzer functions (they should be available globally after importScripts)
  // If analyzer.js exports to module.exports, we need to handle it differently
  // For now, we'll assume the functions are available
  
  try {
    // Check if analyzer functions are available (from importScripts)
    if (typeof self !== 'undefined' && typeof self.analyzePrivacyPolicy === 'function') {
      return self.analyzePrivacyPolicy(text);
    } else if (typeof analyzePrivacyPolicy === 'function') {
      return analyzePrivacyPolicy(text);
    } else {
      // Fallback: basic analysis
      console.warn('ConsentGuard: Analyzer functions not available, using fallback');
      return performBasicAnalysis(text);
    }
  } catch (error) {
    console.error('ConsentGuard: Error in analysis', error);
    return performBasicAnalysis(text);
  }
}

/**
 * Fallback basic analysis if main analyzer fails
 */
function performBasicAnalysis(text) {
  const riskyKeywords = [
    'third party', 'share data', 'sell data', 'tracking',
    'advertising', 'indefinite', 'location', 'camera', 'microphone'
  ];
  
  let riskCount = 0;
  const lowerText = text.toLowerCase();
  
  for (const keyword of riskyKeywords) {
    if (lowerText.includes(keyword)) {
      riskCount++;
    }
  }
  
  const riskScore = Math.min(100, (riskCount / riskyKeywords.length) * 100);
  
  return {
    riskScore: Math.round(riskScore),
    riskLevel: riskScore >= 61 ? 'high' : riskScore >= 31 ? 'medium' : 'low',
    clauses: [],
    message: 'Basic analysis performed'
  };
}

/**
 * Get stored analysis for a URL
 */
async function getStoredAnalysis(url) {
  try {
    const result = await chrome.storage.local.get([`analysis_${url}`]);
    return result[`analysis_${url}`] || null;
  } catch (error) {
    console.error('ConsentGuard: Error getting stored analysis', error);
    return null;
  }
}

/**
 * Store analysis result
 */
async function storeAnalysis(url, analysis, textHash) {
  try {
    const key = `analysis_${url}`;
    const data = {
      analysis: analysis,
      textHash: textHash,
      timestamp: Date.now(),
      url: url
    };
    
    await chrome.storage.local.set({ [key]: data });
    
    // Also store in history (keep last 50 analyses)
    const historyKey = 'analysis_history';
    const history = await chrome.storage.local.get([historyKey]);
    let historyList = history[historyKey] || [];
    
    // Add new entry
    historyList.unshift({
      url: url,
      riskScore: analysis.riskScore,
      riskLevel: analysis.riskLevel,
      timestamp: Date.now()
    });
    
    // Keep only last 50
    historyList = historyList.slice(0, 50);
    
    await chrome.storage.local.set({ [historyKey]: historyList });
  } catch (error) {
    console.error('ConsentGuard: Error storing analysis', error);
  }
}

/**
 * Check if policy has changed
 */
async function checkPolicyChange(url, currentHash) {
  const stored = await getStoredAnalysis(url);
  
  if (!stored) {
    return { changed: true, previousAnalysis: null };
  }
  
  const changed = stored.textHash !== currentHash;
  
  return {
    changed: changed,
    previousAnalysis: stored.analysis,
    previousTimestamp: stored.timestamp
  };
}

/**
 * Message handler for communication with content script and popup
 */
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'analyzePolicy') {
    const { text, url } = request;
    
    // Calculate hash for change detection
    const textHash = hashText(text);
    
    // Check if policy changed
    checkPolicyChange(url, textHash).then(changeInfo => {
      // Perform analysis
      const analysis = analyzePolicy(text, url);
      
      // Add metadata
      analysis.url = url;
      analysis.timestamp = Date.now();
      analysis.changed = changeInfo.changed;
      analysis.previousRiskScore = changeInfo.previousAnalysis?.riskScore;
      analysis.previousTimestamp = changeInfo.previousTimestamp;
      
      // Store analysis
      storeAnalysis(url, analysis, textHash);
      
      // Send response
      sendResponse({ analysis: analysis });
    }).catch(error => {
      console.error('ConsentGuard: Error in analyzePolicy', error);
      sendResponse({ error: error.message });
    });
    
    return true; // Keep channel open for async response
  }
  
  if (request.action === 'getStoredAnalysis') {
    getStoredAnalysis(request.url).then(stored => {
      sendResponse({ analysis: stored?.analysis || null });
    });
    return true;
  }
  
  if (request.action === 'getHistory') {
    chrome.storage.local.get(['analysis_history']).then(result => {
      sendResponse({ history: result.analysis_history || [] });
    });
    return true;
  }
  
  if (request.action === 'exportReport') {
    exportReport(request.url).then(report => {
      sendResponse({ report: report });
    });
    return true;
  }
  
  if (request.action === 'clearStorage') {
    chrome.storage.local.clear().then(() => {
      sendResponse({ success: true });
    });
    return true;
  }
});

/**
 * Export privacy report for a URL
 */
async function exportReport(url) {
  const stored = await getStoredAnalysis(url);
  
  if (!stored || !stored.analysis) {
    return null;
  }
  
  const analysis = stored.analysis;
  
  // Create human-readable report
  const report = {
    url: url,
    analyzedAt: new Date(analysis.timestamp).toISOString(),
    riskScore: analysis.riskScore,
    riskLevel: analysis.riskLevel.toUpperCase(),
    summary: `This privacy policy has a risk score of ${analysis.riskScore}/100, classified as ${analysis.riskLevel.toUpperCase()} risk.`,
    detectedRisks: analysis.clauses.map(clause => ({
      category: clause.categoryName,
      severity: clause.severity,
      description: clause.sentence
    })),
    positiveIndicators: analysis.positiveIndicators || [],
    recommendations: generateRecommendations(analysis)
  };
  
  return report;
}

/**
 * Generate recommendations based on analysis
 */
function generateRecommendations(analysis) {
  const recommendations = [];
  
  if (analysis.riskScore >= 61) {
    recommendations.push('⚠️ HIGH RISK: Consider carefully before agreeing to this policy.');
    recommendations.push('Review the highlighted sections on the page for specific concerns.');
  } else if (analysis.riskScore >= 31) {
    recommendations.push('⚠️ MEDIUM RISK: Review the policy carefully, especially highlighted sections.');
  } else {
    recommendations.push('✓ LOW RISK: This policy appears relatively safe, but always review carefully.');
  }
  
  // Category-specific recommendations
  const hasDataSharing = analysis.clauses.some(c => c.category === 'dataSharing');
  if (hasDataSharing) {
    recommendations.push('This policy mentions sharing data with third parties. Consider what data you share.');
  }
  
  const hasAdvertising = analysis.clauses.some(c => c.category === 'advertising');
  if (hasAdvertising) {
    recommendations.push('This policy mentions advertising/tracking. Check if you can opt out.');
  }
  
  const hasIndefiniteRetention = analysis.clauses.some(c => c.category === 'indefiniteRetention');
  if (hasIndefiniteRetention) {
    recommendations.push('This policy may retain data indefinitely. Consider requesting data deletion.');
  }
  
  return recommendations;
}

// Initialize on install
chrome.runtime.onInstalled.addListener(() => {
  console.log('ConsentGuard installed');
});

