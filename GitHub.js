/**
 * GitHub.js — Any Body Creations deploy helpers.
 * Real implementations used by deploy/index.html:
 *  - githubTokenLogin(token, repo): verify a personal access token against a repo
 *  - pushCommit({token, repo, branch, message, files, onProgress}): fetch each
 *    app file's real contents (relative to the served site) and commit them via
 *    the GitHub Contents API
 *  - githubPagesDeployment(token, repo, branch): enable GitHub Pages
 * The token is only ever sent to api.github.com and is never stored by this file.
 */
(function () {
  'use strict';

  function api(path, token, options) {
    options = options || {};
    return fetch('https://api.github.com' + path, {
      method: options.method || 'GET',
      headers: Object.assign(
        {
          Authorization: 'Bearer ' + token,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
        },
        options.headers || {}
      ),
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  }

  function toBase64(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = '';
    bytes.forEach(function (b) { bin += String.fromCharCode(b); });
    return btoa(bin);
  }

  /** Verify token + repo. Returns repo metadata or throws. */
  async function githubTokenLogin(token, repo) {
    if (!token) throw new Error('Enter a GitHub personal access token first.');
    if (!repo) throw new Error('Enter the repository as owner/name.');
    var res = await api('/repos/' + repo, token);
    if (!res.ok) throw new Error('GitHub returned ' + res.status + '. Check the token scope and repository name.');
    return res.json();
  }

  /** Fetch a file's real text relative to the current page. */
  async function fetchFileText(path, sourceRoot) {
    var root = sourceRoot || './';
    var res = await fetch(root + path, { cache: 'no-store' });
    if (!res.ok) throw new Error('Could not read ' + path + ' (' + res.status + ')');
    return res.text();
  }

  /** Commit files to the repo via the Contents API (one commit per file). */
  async function pushCommit(opts) {
    var token = opts.token, repo = opts.repo, branch = opts.branch || 'main';
    var message = opts.message || 'Update Any Body Creations';
    var files = opts.files || [];
    var onProgress = opts.onProgress || function () {};
    var sourceRoot = opts.sourceRoot || './';
    var done = [];
    for (var i = 0; i < files.length; i++) {
      var file = files[i];
      onProgress('Pushing ' + (i + 1) + '/' + files.length + ': ' + file);
      var content = await fetchFileText(file, sourceRoot);
      var sha = null;
      var getRes = await api('/repos/' + repo + '/contents/' + encodeURIComponent(file).replace(/%2F/g, '/') + '?ref=' + encodeURIComponent(branch), token);
      if (getRes.ok) {
        var existing = await getRes.json();
        sha = existing.sha || null;
      }
      var body = { message: message, content: toBase64(content), branch: branch };
      if (sha) body.sha = sha;
      var putRes = await api('/repos/' + repo + '/contents/' + encodeURIComponent(file).replace(/%2F/g, '/'), token, { method: 'PUT', body: body });
      if (!putRes.ok) throw new Error('Push failed for ' + file + ' (' + putRes.status + ')');
      done.push(file);
    }
    return done;
  }

  /** Enable GitHub Pages for the repo. Resolves 'enabled' or 'already'. */
  async function githubPagesDeployment(token, repo, branch) {
    var res = await api('/repos/' + repo + '/pages', token, {
      method: 'POST',
      body: { source: { branch: branch || 'main', path: '/' } },
    });
    if (res.ok) return 'enabled';
    if (res.status === 409) return 'already';
    throw new Error('Pages request returned ' + res.status);
  }

  window.AnyBodyGitHub = {
    githubTokenLogin: githubTokenLogin,
    pushCommit: pushCommit,
    githubPagesDeployment: githubPagesDeployment,
    _api: api,
  };
})();
