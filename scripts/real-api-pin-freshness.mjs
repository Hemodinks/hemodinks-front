// Avisa quando a revisão fixada da API (real-api-e2e.yml) ficou para trás da developer da API em arquivos que
// mudam o contrato. Só avisa: nunca falha o job, nem quando o GitHub não responde. Motivo: em dez/2026 o pin
// ficou duas semanas em 08/12 e nenhuma tela nova foi testada contra a API real sem ninguém perceber.
import { appendFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

// Pastas da API que mudam rotas, DTOs, regras ou schema; testes, docs e CI não contam.
export const CONTRACT_PATHS = [
  'HemodinksAPI.Api/', 'HemodinksAPI.Application/', 'HemodinksAPI.Domain/', 'HemodinksAPI.Infrastructure/Data/',
];

/** Decide o aviso a partir da resposta de GET /repos/{api}/compare/{pin}...{branch}. Função pura (testada). */
export function assessPin(compare, { pin, branch = 'developer' } = {}) {
  const behind = Number(compare?.ahead_by ?? 0); // commits na developer que o pin não tem
  const files = (compare?.files ?? []).map(file => file.filename).filter(name => CONTRACT_PATHS.some(path => name.startsWith(path)));
  const short = String(pin ?? '').slice(0, 7);
  if (compare?.status === 'diverged') {
    return { level: 'warning', message: `A revisão fixada da API (${short}) não está na ${branch} da API: confira o ref do real-api-e2e.yml.`, files };
  }
  if (behind === 0) return { level: 'notice', message: `A revisão fixada da API (${short}) é a ${branch} atual.`, files };
  if (files.length === 0) {
    return { level: 'notice', message: `A ${branch} da API tem ${behind} commit(s) além de ${short}, sem mudança de contrato.`, files };
  }
  // A comparação do GitHub lista no máximo 300 arquivos; "300+" deixa claro que pode haver mais.
  const count = (compare.files?.length ?? 0) >= 300 ? `${files.length}+` : String(files.length);
  return {
    level: 'warning',
    message: `A ${branch} da API tem ${behind} commit(s) além da revisão fixada (${short}), com ${count} arquivo(s) de contrato `
      + 'alterados. Os testes com a API real não cobrem essas mudanças: atualize o ref em .github/workflows/real-api-e2e.yml.',
    files,
  };
}

const escapeCommand = value => String(value).replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');

async function main() {
  const pin = process.env.HEMODINKS_API_REF;
  const repo = process.env.HEMODINKS_API_REPOSITORY ?? 'Hemodinks/hemodinks-api';
  const branch = process.env.HEMODINKS_API_BRANCH ?? 'developer';
  let result;
  try {
    if (!/^[0-9a-f]{40}$/.test(pin ?? '')) throw new Error('HEMODINKS_API_REF precisa ser um SHA completo.');
    const headers = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
    if (process.env.GH_TOKEN) headers.Authorization = `Bearer ${process.env.GH_TOKEN}`;
    const response = await fetch(`https://api.github.com/repos/${repo}/compare/${pin}...${encodeURIComponent(branch)}?per_page=100`,
      { headers, signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`GitHub respondeu ${response.status}.`);
    result = assessPin(await response.json(), { pin, branch });
  } catch (error) {
    result = { level: 'warning', message: `Não foi possível conferir a revisão fixada da API: ${error.message}`, files: [] };
  }
  console.log(`::${result.level} title=API dos testes com a API real::${escapeCommand(result.message)}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const list = result.files.slice(0, 15).map(name => `- \`${name}\``).join('\n');
    const more = result.files.length > 15 ? `\n- … e mais ${result.files.length - 15}` : '';
    await appendFile(process.env.GITHUB_STEP_SUMMARY,
      `### API dos testes com a API real\n\n${result.message}\n${list ? `\n${list}${more}\n` : ''}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
