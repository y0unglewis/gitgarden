/**
 * GitHub login validation rules matching GitHub's official username constraints:
 * - 1 to 39 characters
 * - ASCII alphanumeric or single hyphens only
 * - Cannot begin or end with a hyphen
 * - No consecutive hyphens
 */
export const GITHUB_USERNAME_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;

export function normalizeGitHubUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export type UsernameValidationResult =
  | { valid: true; trimmed: string; normalized: string }
  | { valid: false; reason: string };

export function validateGitHubUsername(raw: unknown): UsernameValidationResult {
  if (typeof raw !== "string") {
    return { valid: false, reason: "Please enter a GitHub username." };
  }

  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { valid: false, reason: "Please enter a GitHub username." };
  }
  if (trimmed.length > 39) {
    return { valid: false, reason: "GitHub usernames must be 39 characters or fewer." };
  }
  if (!GITHUB_USERNAME_REGEX.test(trimmed)) {
    return {
      valid: false,
      reason: "Use only letters, numbers, and single hyphens (not at the start or end).",
    };
  }

  return {
    valid: true,
    trimmed,
    normalized: normalizeGitHubUsername(trimmed),
  };
}
