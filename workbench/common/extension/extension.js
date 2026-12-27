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
  let flushed = 0;

  context.subscriptions.push(comments, vscode.workspace.registerTextDocumentContentProvider(SCHEME, {
    provideTextDocumentContent: async (uri) => (await ask(`file?${uri.query}`)).text,
  }));

  /** Pliega las pistas ya vistas para que no tapen el código. */
  const fold = () => threads.forEach((t) => { t.collapsibleState = vscode.CommentThreadCollapsibleState.Collapsed; });

  async function showHint(hint, number, total) {
    const uri = vscode.Uri.file(path.join(ROOT, hint.file));
    const document = await vscode.workspace.openTextDocument(uri);
    const line = findAnchor(document.getText(), hint.anchor);
    fold();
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
    fold();
    for (const file of view.files) {
      const query = new URLSearchParams({ step: String(view.step), path: file }).toString();
      const guide = vscode.Uri.from({ scheme: SCHEME, path: `/${file}`, query });
      const mine = vscode.Uri.file(path.join(ROOT, file));
      await vscode.commands.executeCommand('vscode.diff', mine, guide, `${path.basename(file)}: tu código ↔ paso ${view.step}`, { preview: true });
    }
  }

  /** Guarda hasta que no quede nada pendiente: un guardado en curso puede no incluir lo último. */
  async function saveEverything() {
    for (let i = 0; i < 40; i += 1) {
      await vscode.workspace.saveAll(false);
      if (!vscode.workspace.textDocuments.some((d) => d.isDirty && d.uri.scheme === 'file')) return true;
      await new Promise((r) => setTimeout(r, 100));
    }
    return false;
  }

  async function sync() {
    if (busy) return;
    busy = true;
    try {
      const state = await ask('state');
      if (state.flush !== flushed) {
        // El lanzador va a leer o cambiar ficheros: antes se escribe todo lo pendiente.
        if (!await saveEverything()) return;
        flushed = state.flush;
        await ask(`saved?seq=${flushed}`);
      }
      if (state.hints.length < threads.length) threads.splice(0).forEach((t) => t.dispose());
      for (let i = threads.length; i < state.hints.length; i += 1) await showHint(state.hints[i], i + 1, state.hintsTotal);
      const seq = state.view?.seq ?? 0;
      if (seenView !== null && seq > seenView) await showStep(state.view);
      seenView = seq;
    } catch { /* el lanzador puede estar reiniciándose: se vuelve a intentar enseguida */ } finally { busy = false; }
  }

  const timer = setInterval(sync, 500);
  context.subscriptions.push({ dispose: () => clearInterval(timer) });
  sync();
}

module.exports = { activate, deactivate() {} };
