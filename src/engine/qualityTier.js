// @ts-check

/**
 * @typedef {'high' | 'medium' | 'low'} QualityTierName
 *
 * @typedef {object} QualityTierConfig
 * @property {QualityTierName} name
 * @property {number} maxPixelRatio
 * @property {boolean} shadows
 * @property {boolean} bloom
 * @property {boolean} liteMeshes
 */

/** @type {Record<QualityTierName, QualityTierConfig>} */
export const QUALITY_TIERS = {
  high: {
    name: 'high',
    maxPixelRatio: 2,
    shadows: true,
    bloom: true,
    liteMeshes: false,
  },
  medium: {
    name: 'medium',
    maxPixelRatio: 1.5,
    shadows: true,
    bloom: true,
    liteMeshes: false,
  },
  low: {
    name: 'low',
    maxPixelRatio: 1,
    shadows: false,
    bloom: false,
    liteMeshes: true,
  },
};

/**
 * Infers an initial quality tier based on hardware concurrency / viewport size.
 * @returns {QualityTierName}
 */
export function detectInitialQualityTier() {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') {
    return 'medium';
  }
  const cores = navigator.hardwareConcurrency || 4;
  const isSmallMobile = window.innerWidth <= 480;
  if (cores <= 2) return 'low';
  if (isSmallMobile || cores <= 4) return 'medium';
  return 'high';
}

/**
 * Returns the QualityTierConfig for a tier name.
 * @param {QualityTierName} tierName
 * @returns {QualityTierConfig}
 */
export function getQualityTierConfig(tierName) {
  return QUALITY_TIERS[tierName] || QUALITY_TIERS.medium;
}
