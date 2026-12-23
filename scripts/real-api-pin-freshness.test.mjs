import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assessPin } from './real-api-pin-freshness.mjs';

const pin = '90e12db350c11ea72cfbc0d5fe8ba532facb59a4';
const files = (...names) => names.map(filename => ({ filename }));

test('pin igual à developer: só nota', () => {
  const result = assessPin({ status: 'identical', ahead_by: 0, files: [] }, { pin });
  assert.equal(result.level, 'notice');
  assert.match(result.message, /90e12db/);
});

test('commits só de testes, docs e CI: nota, sem aviso', () => {
  const result = assessPin({ status: 'ahead', ahead_by: 3, files: files('docs/release.md', 'HemodinksAPI.Tests/X.cs', '.github/workflows/ci.yml') }, { pin });
  assert.equal(result.level, 'notice');
  assert.deepEqual(result.files, []);
});

test('mudança em endpoint, caso de uso, domínio ou schema: aviso com os arquivos', () => {
  const result = assessPin({ status: 'ahead', ahead_by: 5, files: files(
    'HemodinksAPI.Api/Endpoints/PacienteEndpoints.cs', 'HemodinksAPI.Application/Features/Pacientes/X.cs',
    'HemodinksAPI.Domain/Models/Paciente.cs', 'HemodinksAPI.Infrastructure/Data/Configurations/PacienteConfiguration.cs',
    'HemodinksAPI.Infrastructure/Services/Email.cs', 'README.md') }, { pin });
  assert.equal(result.level, 'warning');
  assert.equal(result.files.length, 4);
  assert.match(result.message, /5 commit\(s\).*4 arquivo\(s\)/);
  assert.match(result.message, /real-api-e2e\.yml/);
});

test('lista truncada pelo GitHub (300 arquivos): contagem com +', () => {
  const many = Array.from({ length: 300 }, (_, i) => ({ filename: `HemodinksAPI.Api/F${i}.cs` }));
  assert.match(assessPin({ status: 'ahead', ahead_by: 80, files: many }, { pin }).message, /300\+ arquivo/);
});

test('pin fora da developer (divergiu): aviso', () => {
  const result = assessPin({ status: 'diverged', ahead_by: 2, behind_by: 1, files: [] }, { pin });
  assert.equal(result.level, 'warning');
  assert.match(result.message, /não está na developer/);
});

test('resposta vazia não quebra', () => assert.equal(assessPin(undefined, { pin }).level, 'notice'));
