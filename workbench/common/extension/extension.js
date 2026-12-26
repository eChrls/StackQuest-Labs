const vscode = require('vscode');
const path = require('node:path');
const { findAnchor } = require('./anchor.js');

const ROOT = '/workspace';
const SCHEME = 'stackquest-guia';

async function ask(route) {
  const res = await fetch(`${process.env.STACKQUEST_URL}/internal/${route}`, { headers: { 'x-stackquest-token': process.env.STACKQUEST_TOKEN } });
  if (!res.ok) throw new Error(`StackQuest respondió ${res.status}`);
  return res.json();
}

function activate(context) {
  if (!process.env.STACKQUEST_URL) return;
  const comments = vscode.comments.createCommentController('stackquest', 'Pistas de StackQuest');
  const threads = [];
  let seenView = null;
  let busy = false;

  context.subscriptions.push(comments, vscode.workspace.registerTextDocumentContentProvider(SCHEME, {
    provideTextDocumentContent: async (uri) => (await ask(`file?${uri.query}`)).text,
  }));

  async function showHint(hint, number, total) {
    const uri = vscode.Uri.file(path.join(ROOT, hint.file));
    const document = await vscode.workspace.openTextDocument(uri);
    const line = findAnchor(document.getText(), hint.anchor);
    const thread = comments.createCommentThread(uri, new vscode.Range(line, 0, line, 0), [{
      author: { name: 'Pista' }, body: new vscode.MarkdownString(hint.text), mode: vscode.CommentMode.Preview,
    }]);
    thread.label = `Pista ${number} de ${total}`;
    thread.canReply = false;
    thread.collapsibleState = vscode.CommentThreadCollapsibleState.Expanded;
    threads.push(thread);
    const editor = await vscode.window.showTextDocument(document, { preview: false });
    editor.revealRange(new vscode.Range(line, 0, line, 0), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
  }

  async function showStep(view) {
    for (const file of view.files) {
      const query = new URLSearchParams({ step: String(view.step), path: file }).toString();
      const guide = vscode.Uri.from({ scheme: SCHEME, path: `/${file}`, query });
      const mine = vscode.Uri.file(path.join(ROOT, file));
      await vscode.commands.executeCommand('vscode.diff', mine, guide, `${path.basename(file)}: tu código ↔ paso ${view.step}`, { preview: true });
    }
  }

  async function sync() {
    if (busy) return;
    busy = true;
    try {
      const state = await ask('state');
      if (state.hints.length < threads.length) threads.splice(0).forEach((t) => t.dispose());
      const fresh = threads.length === 0 && state.hints.length > 1;
      for (let i = threads.length; i < state.hints.length; i += 1) await showHint(state.hints[i], i + 1, state.hintsTotal);
      if (fresh) threads.slice(0, -1).forEach((t) => { t.collapsibleState = vscode.CommentThreadCollapsibleState.Collapsed; });
      const seq = state.view?.seq ?? 0;
      if (seenView !== null && seq > seenView) await showStep(state.view);
      seenView = seq;
    } catch { /* el lanzador puede estar reiniciándose: se reintenta en un segundo */ } finally { busy = false; }
  }

  const timer = setInterval(sync, 1000);
  context.subscriptions.push({ dispose: () => clearInterval(timer) });
  sync();
}

module.exports = { activate, deactivate() {} };
