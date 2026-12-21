// PostToolUse (Edit|Write): commitne a pushne LEN upravený súbor na vetvu redizajn v GitHub repo.
const { execFileSync } = require('child_process');
const path = require('path');
const BRANCH = 'redizajn';
let raw = '';
process.stdin.on('data', d => (raw += d)).on('end', () => {
  try {
    const f = JSON.parse(raw).tool_input.file_path;
    const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
    const rel = path.relative(root, path.resolve(f)).replace(/\\/g, '/');
    if (!rel || rel.startsWith('..') || rel.startsWith('.claude/')) return;
    const git = a => execFileSync('git', a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    if (git(['ls-files', '--others', '--modified', '--exclude-standard', '--', rel]).trim() === '') return;
    git(['add', '--', rel]);
    git(['commit', '-m', 'Redizajn: ' + rel, '-m', 'Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>', '--only', '--', rel]);
    git(['push', 'origin', 'HEAD:refs/heads/' + BRANCH]);
    console.log(JSON.stringify({ systemMessage: 'Commit + push: ' + rel + ' -> ' + BRANCH }));
  } catch (e) {
    console.log(JSON.stringify({ systemMessage: 'Auto-commit zlyhal: ' + String(e.stderr || e.message).split('\n')[0] }));
  }
});
