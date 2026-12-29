/**
 * Central site and creator configuration for GitHem.
 * No fabricated portfolio URL or private personal details.
 */
export const SITE_CONFIG = {
  brandName: "GitHem",
  identifier: "githem",
  tagline: "Every commit tells a story.",
  vietnameseTagline: "Một con hẻm nhỏ, một hành trình lớn.",
  creatorName: "Lewis",
  creatorGithubUrl: "https://github.com/y0unglewis",
  repoUrl: "https://github.com/y0unglewis/githem",
  /**
   * Optional public portfolio URL — set NEXT_PUBLIC_PORTFOLIO_URL when ready.
   * Defaults to null so no placeholder/invented URL is ever displayed.
   */
  portfolioUrl:
    typeof process !== "undefined" && process.env.NEXT_PUBLIC_PORTFOLIO_URL?.trim()
      ? process.env.NEXT_PUBLIC_PORTFOLIO_URL.trim()
      : null,
  defaultNoticeboardMessage:
    "Welcome to our corner alley. Grab an iced milk coffee, peek into the bookshop, and take a slow walk past campus.",
  storageKeys: {
    showCreatorCredit: "githem:show-creator-credit",
    noticeboardNote: "githem:noticeboard-note",
    timezone: "githem:timezone",
  },
} as const;
