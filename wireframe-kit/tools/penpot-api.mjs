/* Tiny client for the Penpot backend RPC API (JSON flavour). */

export class Penpot {
  constructor(base = process.env.PENPOT_URL || 'http://localhost:9001') {
    this.base = base.replace(/\/$/, '');
    this.cookie = '';
    this.sessionId = crypto.randomUUID();
  }

  async rpc(cmd, params = {}, { raw = false, accept = 'application/json' } = {}) {
    const res = await fetch(`${this.base}/api/rpc/command/${cmd}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept,
        ...(this.cookie ? { cookie: this.cookie } : {})
      },
      body: JSON.stringify(params)
    });
    const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    if (setCookie.length) this.cookie = setCookie.map((c) => c.split(';')[0]).join('; ');
    if (raw) return { status: res.status, text: await res.text() };
    const text = await res.text();
    let body;
    try { body = JSON.parse(text); } catch { body = text; }
    if (res.status >= 400) {
      const detail = body && (body.explain || body.hint || body.code) ? (body.explain || body.hint || body.code) : text;
      throw new Error(`${cmd} failed (${res.status}): ${String(detail).slice(0, 900)}`);
    }
    return body;
  }

  async fetchAsset(uri) {
    const res = await fetch(uri, { headers: this.cookie ? { cookie: this.cookie } : {} });
    if (!res.ok) throw new Error(`asset download failed: ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  }

  async loginOrRegister({ email, password, fullname }) {
    try {
      return await this.rpc('login-with-password', { email, password });
    } catch (err) {
      if (!/wrong-credentials|not-found|auth/i.test(String(err.message))) throw err;
      const prep = await this.rpc('prepare-register-profile', { email, password, fullname });
      await this.rpc('register-profile', { token: prep.token, fullname });
      return this.rpc('get-profile', {});
    }
  }

  createFile({ name, projectId, id, isShared = true }) {
    return this.rpc('create-file', { name, projectId, id, isShared });
  }

  getFile(id) {
    return this.rpc('get-file', { id });
  }

  async update(fileId, revn, changes) {
    const res = await this.rpc('update-file', {
      id: fileId,
      sessionId: this.sessionId,
      revn,
      vern: 0,
      changes
    });
    const lagged = Array.isArray(res.lagged) ? res.lagged : [];
    const next = lagged.reduce((acc, l) => Math.max(acc, l.revn || 0), res.revn || revn);
    return next > revn ? next : revn + 1;
  }

  /** export-binfile answers with an SSE stream whose last event carries the asset uri. */
  async exportBinfile(fileId, { includeLibraries = false, embedAssets = true } = {}) {
    const { status, text } = await this.rpc(
      'export-binfile',
      { fileId, includeLibraries, embedAssets },
      { raw: true, accept: 'text/event-stream' }
    );
    if (status >= 400) throw new Error(`export-binfile failed (${status}): ${text.slice(0, 400)}`);
    const match = /"~#uri"\s*:\s*"([^"]+)"/.exec(text);
    if (!match) throw new Error(`export-binfile gave no uri: ${text.slice(0, 400)}`);
    return this.fetchAsset(match[1]);
  }

  /** import-binfile takes a multipart upload and also streams progress back. */
  async importBinfile(projectId, buffer, name) {
    const form = new FormData();
    form.append('project-id', projectId);
    form.append('name', name);
    form.append('file', new Blob([buffer], { type: 'application/zip' }), `${name}.penpot`);
    const res = await fetch(`${this.base}/api/rpc/command/import-binfile`, {
      method: 'POST',
      headers: { accept: 'text/event-stream', ...(this.cookie ? { cookie: this.cookie } : {}) },
      body: form
    });
    const text = await res.text();
    if (res.status >= 400) throw new Error(`import-binfile failed (${res.status}): ${text.slice(0, 600)}`);
    return text;
  }
}
