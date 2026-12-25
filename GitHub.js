/** GitHub deployment helpers. Tokens are never stored by this module. */
(function () {
  'use strict';

  function validRepo(repo) {
    return /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(String(repo || ''));
  }
  function repoPath(repo, suffix) {
    if (!validRepo(repo)) throw new Error('Use a repository in owner/name format.');
    return '/repos/' + repo + suffix;
  }
  async function api(path, token, options) {
    const settings = options || {};
    let response;
    try {
      response = await fetch('https://api.github.com' + path, {
        method: settings.method || 'GET',
        headers: {
          Authorization: 'Bearer ' + token,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
        body: settings.body ? JSON.stringify(settings.body) : undefined,
      });
    } catch (_) {
      throw new Error('Could not reach GitHub. Check your connection and try again.');
    }
    let data = {};
    try { data = await response.json(); } catch (_) { /* Empty response body. */ }
    if (!response.ok) {
      const detail = typeof data.message === 'string' ? data.message : ('HTTP ' + response.status);
      throw new Error('GitHub ' + response.status + ': ' + detail);
    }
    return data;
  }
  function encodeBase64(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }
  function validBranch(branch) {
    return /^[A-Za-z0-9._/-]+$/.test(branch) && !branch.includes('..') && !branch.startsWith('/') && !branch.endsWith('/');
  }
  function validFilePath(path) {
    return typeof path === 'string' && path.length > 0 && !path.startsWith('/') && !path.split('/').some((part) => !part || part === '.' || part === '..');
  }
  async function githubTokenLogin(token, repo) {
    if (!token) throw new Error('Enter a GitHub personal access token first.');
    if (!validRepo(repo)) throw new Error('Use a repository in owner/name format.');
    return api(repoPath(repo, ''), token);
  }
  async function fetchFileText(path, sourceRoot) {
    if (!validFilePath(path)) throw new Error('Unsafe app file path: ' + path);
    let response;
    try { response = await fetch((sourceRoot || './') + path, { cache: 'no-store' }); }
    catch (_) { throw new Error('Could not read app file: ' + path); }
    if (!response.ok) throw new Error('Could not read ' + path + ' (HTTP ' + response.status + ').');
    return response.text();
  }
  /** Upload blobs, create one Git tree and atomically advance the requested branch. */
  async function pushCommit(opts) {
    const token = opts.token;
    const repo = opts.repo;
    const branch = opts.branch || 'main';
    const message = String(opts.message || 'Update Any Body Creations').trim().slice(0, 200) || 'Update Any Body Creations';
    const files = Array.from(new Set(opts.files || []));
    const notify = opts.onProgress || function () {};
    const sourceRoot = opts.sourceRoot || './';
    if (!token) throw new Error('A GitHub token is required.');
    if (!validRepo(repo)) throw new Error('Use a repository in owner/name format.');
    if (!validBranch(branch)) throw new Error('Enter a valid branch name.');
    if (!files.length) throw new Error('No app files were selected for publishing.');
    if (files.some((file) => !validFilePath(file))) throw new Error('The app file list contains an invalid path.');

    const root = repoPath(repo, '');
    const ref = await api(root + '/git/ref/heads/' + encodeURIComponent(branch), token);
    const parentSha = ref.object && ref.object.sha;
    if (!parentSha) throw new Error('GitHub did not return the selected branch commit.');
    const parent = await api(root + '/git/commits/' + encodeURIComponent(parentSha), token);
    const treeEntries = [];
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      notify('Preparing ' + (i + 1) + '/' + files.length + ': ' + file);
      const content = await fetchFileText(file, sourceRoot);
      const blob = await api(root + '/git/blobs', token, {
        method: 'POST',
        body: { content: encodeBase64(content), encoding: 'base64' },
      });
      if (!blob.sha) throw new Error('GitHub did not accept ' + file + '.');
      treeEntries.push({ path: file, mode: '100644', type: 'blob', sha: blob.sha });
    }
    notify('Creating one release commit…');
    const tree = await api(root + '/git/trees', token, {
      method: 'POST',
      body: { base_tree: parent.tree.sha, tree: treeEntries },
    });
    const commit = await api(root + '/git/commits', token, {
      method: 'POST',
      body: { message, tree: tree.sha, parents: [parentSha] },
    });
    await api(root + '/git/refs/heads/' + encodeURIComponent(branch), token, {
      method: 'PATCH', body: { sha: commit.sha, force: false },
    });
    return files;
  }
  async function githubPagesDeployment(token, repo, branch) {
    if (!validBranch(branch || 'main')) throw new Error('Enter a valid branch name.');
    try {
      await api(repoPath(repo, '/pages'), token, {
        method: 'POST', body: { source: { branch: branch || 'main', path: '/' } },
      });
      return 'enabled';
    } catch (error) {
      if (/GitHub 409/.test(error.message)) return 'already';
      if (/GitHub 422/.test(error.message)) {
        try { await api(repoPath(repo, '/pages'), token); return 'already'; } catch (_) { /* Preserve the original validation error. */ }
      }
      throw error;
    }
  }
  window.AnyBodyGitHub = {
    githubTokenLogin,
    pushCommit,
    githubPagesDeployment,
  };
})();
