// @ts-check
import { sanitizeExternalUrl } from './publishSanitizer.js';

/**
 * Validates and normalizes a public GitHub handle.
 * @param {string} raw
 * @returns {{ ok: boolean, handle: string, reason?: string }}
 */
export function validateGithubHandle(raw) {
  const clean = (raw || '').trim().replace(/^@+/, '');
  if (!clean || !/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(clean)) {
    return {
      ok: false,
      handle: '',
      reason: 'Enter a valid GitHub handle (letters, numbers, hyphens).',
    };
  }
  return { ok: true, handle: clean };
}

/**
 * Fetches read-only public GitHub user profile + top repositories (zero tokens in browser)
 * and builds ready ShowcaseItems for the creator inventory.
 * @param {string} rawHandle
 * @param {{ fetchImpl?: typeof fetch }} [opts]
 * @returns {Promise<
 *   | { ok: true, handle: string, profile: { name: string, bio: string, followers: number, publicRepos: number, totalStars: number }, items: import('../core/store.js').ShowcaseItem[] }
 *   | { ok: false, reason: string }
 * >}
 */
export async function fetchPublicGithubShowcase(rawHandle, opts = {}) {
  const check = validateGithubHandle(rawHandle);
  if (!check.ok) {
    return { ok: false, reason: check.reason || 'Invalid GitHub handle.' };
  }

  const fetchFn = opts.fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);
  if (!fetchFn) {
    return { ok: false, reason: 'Network fetch is unavailable in this environment.' };
  }

  const handle = check.handle;
  const headers = { Accept: 'application/vnd.github+json' };

  try {
    const userRes = await fetchFn(`https://api.github.com/users/${encodeURIComponent(handle)}`, {
      headers,
    });
    if (userRes.status === 404) {
      return { ok: false, reason: `GitHub user "@${handle}" was not found.` };
    }
    if (userRes.status === 403 || userRes.status === 429) {
      return { ok: false, reason: 'GitHub public rate limit reached. Try again in a few minutes.' };
    }
    if (!userRes.ok) {
      return { ok: false, reason: `GitHub API returned status ${userRes.status}.` };
    }

    const userData = /** @type {any} */ (await userRes.json());
    const reposRes = await fetchFn(
      `https://api.github.com/users/${encodeURIComponent(handle)}/repos?sort=updated&per_page=20`,
      { headers }
    );
    const reposRaw = reposRes.ok ? /** @type {any[]} */ (await reposRes.json()) : [];
    const sortedRepos = Array.isArray(reposRaw)
      ? [...reposRaw]
          .filter((r) => !r.fork)
          .sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0))
      : [];
    const fallbackRepos =
      sortedRepos.length > 0 ? sortedRepos : Array.isArray(reposRaw) ? reposRaw : [];
    const topRepos = fallbackRepos.slice(0, 4);

    const totalStars = Array.isArray(reposRaw)
      ? reposRaw.reduce((sum, r) => sum + (Number(r.stargazers_count) || 0), 0)
      : 0;

    const login = String(userData.login || handle);
    const displayName = String(userData.name || login);
    const profileUrl = sanitizeExternalUrl(userData.html_url) || `https://github.com/${login}`;

    /** @type {import('../core/store.js').ShowcaseItem[]} */
    const items = [
      {
        id: `gh-wall-${login.toLowerCase()}`,
        type: 'GitHubWall',
        title: `@${login} GitHub Stats`,
        description:
          (userData.bio ? `${String(userData.bio)} · ` : '') +
          `${Number(userData.public_repos) || 0} public repos · ${totalStars} stars · ${Number(userData.followers) || 0} followers`,
        tags: ['GitHub', 'Open Source'],
        media: { kind: 'none' },
        link: { url: profileUrl, label: 'View GitHub Profile' },
        meta: {
          accent: '#7ab8ff',
          stars: totalStars,
          publicRepos: Number(userData.public_repos) || 0,
        },
        sample: false,
        status: 'ready',
      },
    ];

    const palette = ['#5be0b6', '#f2b149', '#d57cf8', '#5fa8e8'];
    topRepos.forEach((repo, idx) => {
      const repoUrl = sanitizeExternalUrl(repo.html_url) || `${profileUrl}/${repo.name}`;
      const lang = repo.language ? String(repo.language) : 'Code';
      const stars = Number(repo.stargazers_count) || 0;
      items.push({
        id: `gh-repo-${login.toLowerCase()}-${String(repo.id || idx)}`,
        type: idx === 0 ? 'Repos' : 'RepoCard',
        title: String(repo.name || `Repo ${idx + 1}`).slice(0, 48),
        description:
          `${repo.description ? String(repo.description) : 'Public repository'} (${stars}★ · ${lang})`.slice(
            0,
            220
          ),
        tags: ['GitHub', lang].slice(0, 3),
        media: { kind: 'none' },
        link: { url: repoUrl, label: 'View Repo' },
        meta: {
          accent: palette[idx % palette.length],
          stars,
        },
        sample: false,
        status: 'ready',
      });
    });

    return {
      ok: true,
      handle: login,
      profile: {
        name: displayName,
        bio: String(userData.bio || ''),
        followers: Number(userData.followers) || 0,
        publicRepos: Number(userData.public_repos) || 0,
        totalStars,
      },
      items,
    };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'Unable to reach GitHub right now.',
    };
  }
}
