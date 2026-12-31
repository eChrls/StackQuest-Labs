const vscode = require('vscode');
const path = require('node:path');
const { findAnchor } = require('./anchor.js');

const ROOT = '/workspace';
const SCHEME = 'stackquest-guide';

async function ask(route) {
  const res = await fetch(`${process.env.STACKQUEST_URL}/internal/${route}`, { headers: { 'x-stackquest-token': process.env.STACKQUEST_TOKEN } });
  if (!res.ok) throw new Error(`StackQuest answered ${res.status}`);
  return res.json();
}

function activate(context) {
  if (!process.env.STACKQUEST_URL) return;
  const comments = vscode.comments.createCommentController('stackquest', 'StackQuest hints');
  const threads = [];
  let seenView = null;
  let busy = false;
  let flushed = 0;

  context.subscriptions.push(comments, vscode.workspace.registerTextDocumentContentProvider(SCHEME, {
    provideTextDocumentContent: async (uri) => (await ask(`file?${uri.query}`)).text,
  }));

  /** Folds the hints already seen so that they do not cover the code. */
  const fold = () => threads.forEach((t) => { t.collapsibleState = vscode.CommentThreadCollapsibleState.Collapsed; });

  async function showHint(hint, number, total) {
    const uri = vscode.Uri.file(path.join(ROOT, hint.file));
    const document = await vscode.workspace.openTextDocument(uri);
    const line = findAnchor(document.getText(), hint.anchor);
    fold();
    const thread = comments.createCommentThread(uri, new vscode.Range(line, 0, line, 0), [{
      author: { name: 'Hint' }, body: new vscode.MarkdownString(hint.text), mode: vscode.CommentMode.Preview,
    }]);
    thread.label = `Hint ${number} of ${total}`;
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
      await vscode.commands.executeCommand('vscode.diff', mine, guide, `${path.basename(file)}: your code ↔ step ${view.step}`, { preview: true });
    }
  }

  /** Saves until nothing is pending: a save in progress may miss the latest edit. */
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
        // The launcher is about to read or change files: write everything pending first.
        if (!await saveEverything()) return;
        flushed = state.flush;
        await ask(`saved?seq=${flushed}`);
      }
      if (state.hints.length < threads.length) threads.splice(0).forEach((t) => t.dispose());
      for (let i = threads.length; i < state.hints.length; i += 1) await showHint(state.hints[i], i + 1, state.hintsTotal);
      const seq = state.view?.seq ?? 0;
      if (seenView !== null && seq > seenView) await showStep(state.view);
      seenView = seq;
    } catch { /* the launcher may be restarting: it is retried at once */ } finally { busy = false; }
  }

  const timer = setInterval(sync, 500);
  context.subscriptions.push({ dispose: () => clearInterval(timer) });
  sync();
}

module.exports = { activate, deactivate() {} };
