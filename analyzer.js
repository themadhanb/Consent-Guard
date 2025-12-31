/**
 * ConsentGuard - Privacy Policy Analyzer
 * 
 * This module implements a hybrid approach to analyze privacy policies:
 * 1. Rule-based keyword & pattern detection (regex)
 * 2. Lightweight NLP (sentence classification / keyword grouping)
 * 
 * The analyzer identifies risky clauses and assigns a risk score (0-100).
 */

/**
 * Risk categories and their associated keywords/phrases
 * Each category has keywords, patterns, and a weight for scoring
 */
const RISK_CATEGORIES = {
  dataSharing: {
    name: "Data Sharing with Third Parties",
    keywords: [
      'third party', 'third-party', 'share with', 'disclose to',
      'provide to', 'transfer to', 'sell to', 'partner', 'affiliate',
      'service provider', 'vendor', 'subcontractor'
    ],
    patterns: [
      /share\s+(?:your|user|personal|customer)\s+data/i,
      /disclose\s+(?:information|data)\s+to/i,
      /transfer\s+(?:your|user)\s+data/i,
      /sell\s+(?:your|user|personal)\s+data/i
    ],
    weight: 20, // Maximum points this category can contribute
    severity: 'high'
  },
  
  advertising: {
    name: "Advertising & Tracking",
    keywords: [
      'advertising', 'advertisement', 'advertise', 'targeted ads',
      'personalized ads', 'tracking', 'track', 'cookies', 'beacons',
      'pixels', 'analytics', 'ad network', 'advertiser', 'marketing'
    ],
    patterns: [
      /use\s+(?:your|user)\s+data\s+for\s+advertising/i,
      /targeted\s+(?:advertising|ads|marketing)/i,
      /track\s+(?:your|user|visitor)\s+(?:behavior|activity|movements)/i,
      /personalized\s+(?:advertising|ads|marketing)/i
    ],
    weight: 15,
    severity: 'medium'
  },
  
  locationAccess: {
    name: "Location, Camera, Microphone Access",
    keywords: [
      'location', 'gps', 'geolocation', 'camera', 'microphone',
      'device location', 'precise location', 'photo', 'video',
      'audio recording', 'record audio', 'access camera', 'access microphone'
    ],
    patterns: [
      /access\s+(?:your|device)\s+(?:location|camera|microphone)/i,
      /collect\s+(?:your|device)\s+location/i,
      /use\s+(?:your|device)\s+(?:camera|microphone)/i,
      /record\s+(?:audio|video|conversations)/i
    ],
    weight: 15,
    severity: 'medium'
  },
  
  indefiniteRetention: {
    name: "Indefinite Data Retention",
    keywords: [
      'indefinite', 'permanently', 'forever', 'retain indefinitely',
      'keep indefinitely', 'store indefinitely', 'no time limit',
      'until deleted', 'as long as necessary', 'retention period'
    ],
    patterns: [
      /retain\s+(?:data|information)\s+indefinitely/i,
      /keep\s+(?:data|information)\s+(?:forever|permanently|indefinitely)/i,
      /store\s+(?:data|information)\s+indefinitely/i,
      /no\s+(?:time\s+)?limit\s+on\s+(?:data|information)\s+retention/i
    ],
    weight: 15,
    severity: 'high'
  },
  
  dataSale: {
    name: "Data Sale or Transfer",
    keywords: [
      'sell data', 'sell information', 'sell personal information',
      'monetize', 'data broker', 'data marketplace', 'transfer ownership',
      'business transfer', 'merger', 'acquisition'
    ],
    patterns: [
      /sell\s+(?:your|user|personal|customer)\s+(?:data|information)/i,
      /monetize\s+(?:your|user)\s+(?:data|information)/i,
      /transfer\s+(?:data|information)\s+(?:in|during)\s+(?:merger|acquisition|sale)/i
    ],
    weight: 20,
    severity: 'high'
  },
  
  biometricData: {
    name: "Biometric Data Collection",
    keywords: [
      'biometric', 'fingerprint', 'facial recognition', 'face scan',
      'voice print', 'iris scan', 'retina scan', 'gait analysis'
    ],
    patterns: [
      /collect\s+(?:biometric|fingerprint|facial)\s+data/i,
      /use\s+(?:facial|voice|biometric)\s+recognition/i
    ],
    weight: 10,
    severity: 'high'
  },
  
  noOptOut: {
    name: "Limited or No Opt-Out Options",
    keywords: [
      'cannot opt out', 'no opt out', 'required', 'mandatory',
      'must provide', 'cannot disable', 'no choice', 'compulsory'
    ],
    patterns: [
      /cannot\s+(?:opt\s+out|disable|refuse)/i,
      /no\s+(?:option|choice|way)\s+to\s+(?:opt\s+out|disable|refuse)/i,
      /mandatory\s+(?:collection|sharing|use)/i
    ],
    weight: 10,
    severity: 'medium'
  }
};

/**
 * Positive indicators that reduce risk score
 * These suggest good privacy practices
 */
const POSITIVE_INDICATORS = {
  keywords: [
    'opt out', 'opt-out', 'unsubscribe', 'delete data', 'right to deletion',
    'data portability', 'access your data', 'privacy by design',
    'minimal data', 'only necessary', 'encrypted', 'anonymized',
    'limited retention', 'specific purpose', 'your consent required'
  ],
  patterns: [
    /you\s+can\s+(?:opt\s+out|delete|access|export)\s+your\s+data/i,
    /right\s+to\s+(?:deletion|access|portability)/i,
    /data\s+is\s+(?:encrypted|anonymized|minimal)/i,
    /only\s+(?:collect|use|store)\s+(?:necessary|minimal)\s+data/i
  ],
  weight: -5 // Negative weight reduces risk score
};

/**
 * Extracts and cleans text from the DOM
 * @param {Document} document - The document object
 * @returns {string} Cleaned text content
 */
function extractPolicyText(document) {
  // Common selectors for privacy policy content
  const contentSelectors = [
    'main',
    'article',
    '[role="main"]',
    '.privacy-policy',
    '.privacy',
    '.terms',
    '.terms-of-service',
    '#privacy-policy',
    '#privacy',
    '#terms',
    '.content',
    '.policy-content',
    '.legal-content'
  ];
  
  let text = '';
  
  // Try to find the main content area
  for (const selector of contentSelectors) {
    const element = document.querySelector(selector);
    if (element) {
      text = element.innerText || element.textContent || '';
      if (text.length > 500) { // Found substantial content
        break;
      }
    }
  }
  
  // Fallback: use body if no specific content area found
  if (text.length < 500) {
    const body = document.body;
    if (body) {
      text = body.innerText || body.textContent || '';
    }
  }
  
  // Clean the text
  return cleanText(text);
}

/**
 * Cleans extracted text by removing extra whitespace and normalizing
 * @param {string} text - Raw text
 * @returns {string} Cleaned text
 */
function cleanText(text) {
  if (!text) return '';
  
  // Remove excessive whitespace
  text = text.replace(/\s+/g, ' ');
  
  // Remove common navigation/footer noise
  text = text.replace(/\b(cookie|privacy|terms|home|about|contact)\s+(policy|settings|preferences)\b/gi, '');
  
  // Trim
  text = text.trim();
  
  return text;
}

/**
 * Splits text into sentences for analysis
 * @param {string} text - Text to split
 * @returns {Array<string>} Array of sentences
 */
function splitIntoSentences(text) {
  // Simple sentence splitting (can be improved)
  const sentences = text
    .split(/[.!?]+/)
    .map(s => s.trim())
    .filter(s => s.length > 20); // Filter out very short fragments
  
  return sentences;
}

/**
 * Checks if a sentence matches a pattern
 * @param {string} sentence - Sentence to check
 * @param {RegExp} pattern - Regex pattern
 * @returns {boolean} True if matches
 */
function matchesPattern(sentence, pattern) {
  try {
    return pattern.test(sentence);
  } catch (e) {
    return false;
  }
}

/**
 * Checks if a sentence contains any keywords
 * @param {string} sentence - Sentence to check
 * @param {Array<string>} keywords - Keywords to search for
 * @returns {boolean} True if contains keyword
 */
function containsKeyword(sentence, keywords) {
  const lowerSentence = sentence.toLowerCase();
  return keywords.some(keyword => lowerSentence.includes(keyword.toLowerCase()));
}

/**
 * Analyzes a sentence for risk indicators
 * @param {string} sentence - Sentence to analyze
 * @returns {Object} Analysis result with category and confidence
 */
function analyzeSentence(sentence) {
  const results = [];
  
  // Check each risk category
  for (const [categoryKey, category] of Object.entries(RISK_CATEGORIES)) {
    let score = 0;
    let matchedPatterns = [];
    let matchedKeywords = [];
    
    // Check patterns
    for (const pattern of category.patterns) {
      if (matchesPattern(sentence, pattern)) {
        score += 2; // Patterns are more specific, higher weight
        matchedPatterns.push(pattern.toString());
      }
    }
    
    // Check keywords
    if (containsKeyword(sentence, category.keywords)) {
      score += 1;
      matchedKeywords = category.keywords.filter(k => 
        sentence.toLowerCase().includes(k.toLowerCase())
      );
    }
    
    if (score > 0) {
      results.push({
        category: categoryKey,
        categoryName: category.name,
        score: score,
        severity: category.severity,
        matchedPatterns,
        matchedKeywords,
        sentence: sentence
      });
    }
  }
  
  // Check for positive indicators
  let positiveScore = 0;
  for (const pattern of POSITIVE_INDICATORS.patterns) {
    if (matchesPattern(sentence, pattern)) {
      positiveScore += 1;
    }
  }
  if (containsKeyword(sentence, POSITIVE_INDICATORS.keywords)) {
    positiveScore += 1;
  }
  
  return {
    risks: results,
    positiveScore: positiveScore
  };
}

/**
 * Main analysis function
 * Analyzes privacy policy text and returns risk assessment
 * @param {string} text - Privacy policy text
 * @returns {Object} Analysis result with risk score and detected clauses
 */
function analyzePrivacyPolicy(text) {
  if (!text || text.length < 100) {
    return {
      riskScore: 0,
      riskLevel: 'low',
      message: 'Insufficient text to analyze',
      clauses: [],
      positiveIndicators: []
    };
  }
  
  const sentences = splitIntoSentences(text);
  const allRisks = [];
  const positiveIndicators = [];
  let totalRiskScore = 0;
  const categoryScores = {};
  
  // Initialize category scores
  for (const categoryKey of Object.keys(RISK_CATEGORIES)) {
    categoryScores[categoryKey] = 0;
  }
  
  // Analyze each sentence
  for (const sentence of sentences) {
    const analysis = analyzeSentence(sentence);
    
    // Process risks
    for (const risk of analysis.risks) {
      // Add to category score (capped at category weight)
      const category = RISK_CATEGORIES[risk.category];
      const currentScore = categoryScores[risk.category];
      const additionalScore = Math.min(risk.score, category.weight - currentScore);
      
      if (additionalScore > 0) {
        categoryScores[risk.category] += additionalScore;
        totalRiskScore += additionalScore;
        
        allRisks.push({
          category: risk.category,
          categoryName: risk.categoryName,
          severity: risk.severity,
          sentence: risk.sentence.substring(0, 200), // Truncate long sentences
          matchedKeywords: risk.matchedKeywords.slice(0, 3) // Limit keywords shown
        });
      }
    }
    
    // Process positive indicators
    if (analysis.positiveScore > 0) {
      positiveIndicators.push({
        sentence: sentence.substring(0, 200),
        score: analysis.positiveScore
      });
      totalRiskScore += POSITIVE_INDICATORS.weight * analysis.positiveScore;
    }
  }
  
  // Calculate final risk score (0-100 scale)
  // Normalize based on maximum possible score
  const maxPossibleScore = Object.values(RISK_CATEGORIES)
    .reduce((sum, cat) => sum + cat.weight, 0);
  
  let normalizedScore = Math.min(100, Math.max(0, (totalRiskScore / maxPossibleScore) * 100));
  
  // Round to integer
  normalizedScore = Math.round(normalizedScore);
  
  // Determine risk level
  let riskLevel = 'low';
  if (normalizedScore >= 61) {
    riskLevel = 'high';
  } else if (normalizedScore >= 31) {
    riskLevel = 'medium';
  }
  
  // Remove duplicates and sort by severity
  const uniqueClauses = removeDuplicateClauses(allRisks);
  uniqueClauses.sort((a, b) => {
    const severityOrder = { 'high': 3, 'medium': 2, 'low': 1 };
    return (severityOrder[b.severity] || 0) - (severityOrder[a.severity] || 0);
  });
  
  return {
    riskScore: normalizedScore,
    riskLevel: riskLevel,
    clauses: uniqueClauses,
    positiveIndicators: positiveIndicators.slice(0, 5), // Limit positive indicators
    categoryScores: categoryScores,
    analyzedSentences: sentences.length
  };
}

/**
 * Removes duplicate clauses based on category and similar sentences
 * @param {Array} clauses - Array of risk clauses
 * @returns {Array} Deduplicated clauses
 */
function removeDuplicateClauses(clauses) {
  const seen = new Set();
  const unique = [];
  
  for (const clause of clauses) {
    // Create a key based on category and first few words of sentence
    const sentenceKey = clause.sentence.substring(0, 50).toLowerCase();
    const key = `${clause.category}:${sentenceKey}`;
    
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(clause);
    }
  }
  
  return unique;
}

/**
 * Detects if current page is likely a privacy policy or terms page
 * @param {Document} document - The document object
 * @param {string} url - Current page URL
 * @returns {boolean} True if likely a policy page
 */
function isPolicyPage(document, url) {
  // Check URL patterns
  const urlPatterns = [
    /privacy/i,
    /terms/i,
    /legal/i,
    /policy/i,
    /agreement/i,
    /conditions/i
  ];
  
  const urlMatch = urlPatterns.some(pattern => pattern.test(url));
  
  // Check page title
  const title = document.title || '';
  const titlePatterns = [
    /privacy/i,
    /terms/i,
    /legal/i,
    /policy/i
  ];
  
  const titleMatch = titlePatterns.some(pattern => pattern.test(title));
  
  // Check for common privacy policy indicators in content
  const bodyText = document.body ? (document.body.innerText || '').toLowerCase() : '';
  const contentIndicators = [
    'privacy policy',
    'terms of service',
    'terms and conditions',
    'data collection',
    'personal information',
    'we collect',
    'we use your data'
  ];
  
  const contentMatch = contentIndicators.some(indicator => 
    bodyText.includes(indicator)
  );
  
  // If at least 2 indicators match, consider it a policy page
  const matchCount = [urlMatch, titleMatch, contentMatch].filter(Boolean).length;
  return matchCount >= 2 || (urlMatch && contentMatch);
}

// Export functions for use in other modules
// Support both CommonJS (Node.js) and global scope (importScripts)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    analyzePrivacyPolicy,
    extractPolicyText,
    isPolicyPage,
    RISK_CATEGORIES
  };
}

// Make functions available globally for importScripts (Manifest V3 service workers)
if (typeof self !== 'undefined') {
  self.analyzePrivacyPolicy = analyzePrivacyPolicy;
  self.extractPolicyText = extractPolicyText;
  self.isPolicyPage = isPolicyPage;
  self.RISK_CATEGORIES = RISK_CATEGORIES;
}

