import { DevConsoleBufferService } from './dev-console-buffer.service';

describe('DevConsoleBufferService', () => {
  const formatArgs = (args: unknown[]) =>
    (DevConsoleBufferService as unknown as { formatArgs: (args: unknown[]) => string }).formatArgs(args);
  const debugTitle = '\u{1F50D} FILTROS RECEBIDOS:';

  it('preserva mensagens cruas com emojis e quebras de linha', () => {
    const message = formatArgs([
      debugTitle,
      JSON.stringify({ contrato_id: 17, parcelas: [1] }, null, 2),
    ]);

    expect(message).toContain(debugTitle);
    expect(message).toContain('"contrato_id": 17');
    expect(message).toContain('\n');
  });

  it('formata objetos do console em bloco legivel para a lista do modo dev', () => {
    const message = formatArgs([
      'Resultado:',
      {
        contrato_id: 17,
        parcelas: [1],
        status: 'success',
      },
    ]);

    expect(message).toContain('Resultado:');
    expect(message).toContain('contrato_id: 17');
    expect(message).toContain("status: 'success'");
    expect(message).toContain('\n');
  });
});
