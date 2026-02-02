# Segmento U construído PERFEITAMENTE segundo CNAB 240 Sicoob
# Documentação: ESPECIFICACOES_RETORNO_CNAB_SICOOB.md linhas 118-140

# Vou construir posição por posição para garantir 240 chars exatos
segmento_u_parts = {
    'banco': ('756', 1, 3),                                    # Pos 1-3
    'lote': ('0001', 4, 7),                                   # Pos 4-7
    'tipo_registro': ('3', 8, 8),                             # Pos 8
    'sequencial': ('00002', 9, 13),                           # Pos 9-13
    'segmento': ('U', 14, 14),                                # Pos 14
    'cnab1': (' ', 15, 15),                                   # Pos 15
    'codigo_movimento': ('06', 16, 17),                       # Pos 16-17
    'juros': ('0000000000000', 18, 32),                       # Pos 18-32 (15 chars)
    'desconto': ('0000000000000', 33, 47),                    # Pos 33-47 (15 chars)
    'abatimento': ('0000000000000', 48, 62),                  # Pos 48-62 (15 chars)
    'iof': ('0000000000000', 63, 77),                         # Pos 63-77 (15 chars)
    'valor_pago': ('0000000366667', 78, 92),                  # Pos 78-92 (15 chars) - 13 dígitos com 2 decimais = R$ 3666.67
    'valor_liquido': ('0000000366667', 93, 107),              # Pos 93-107 (15 chars)
    'outras_despesas': ('0000000000000', 108, 122),           # Pos 108-122 (15 chars)
    'outros_creditos': ('0000000000000', 123, 137),           # Pos 123-137 (15 chars)
    'data_ocorrencia': ('02022026', 138, 145),                # Pos 138-145 (8 chars)
    'data_credito': ('02022026', 146, 153),                   # Pos 146-153 (8 chars)
    'cod_ocor_pag': ('0000', 154, 157),                       # Pos 154-157 (4 chars)
    'data_ocor_pag': ('00000000', 158, 165),                  # Pos 158-165 (8 chars)
    'valor_ocor_pag': ('0000000000000', 166, 180),            # Pos 166-180 (15 chars)
    'complemento': (' ' * 30, 181, 210),                      # Pos 181-210 (30 chars)
    'banco_corresp': ('756', 211, 213),                       # Pos 211-213 (3 chars)
    'nosso_banco_corresp': ('00000000000000000000', 214, 233),# Pos 214-233 (20 chars)
    'cnab2': (' ' * 7, 234, 240),                             # Pos 234-240 (7 chars)
}

# Construir string posição por posição
segmento_u = ''
for field, (value, start, end) in segmento_u_parts.items():
    expected_len = end - start + 1
    actual_len = len(value)
    if actual_len != expected_len:
        print(f'⚠️  {field}: esperado {expected_len} chars, tem {actual_len} chars - AJUSTANDO')
        if actual_len < expected_len:
            # Para valores monetários, padding deve ser à esquerda com zeros
            if field.startswith('valor') or field in ['juros', 'desconto', 'abatimento', 'iof', 'outras_despesas', 'outros_creditos', 'sequencial']:
                value = value.rjust(expected_len, '0')  # Padding à ESQUERDA
            else:
                value = value.ljust(expected_len, ' ')
        else:
            value = value[:expected_len]
    segmento_u += value
    print(f'{field:20} | Pos {start:3}-{end:3} ({expected_len:2} chars) | "{value}"')

print(f'\n✅ Segmento U final: {len(segmento_u)} chars (esperado: 240)')
print(f'Conteúdo:\n{segmento_u}')

lines = [
    '75600000         263593822000143                    03042200000002975770SPE R J EMPREENDIMENTOS LTDA  SICOOB                                  20202202612402400000408100000' + ' ' * 69,
    '75600011T01  040 2063593822000143                    0304220000000297577 SPE R J EMPREENDIMENTOS LTDA                                                                                  947015760202202612402400000408100000' + ' ' * 21,
    '7560001300001T 06030422000000029757700000000075040141010 22BOL-6-004-468151505202600000000036666700000 02N02022026000000000000000000000000000000000000000000000000000000000000000000000000000000BOL-6-004-46815039       3000   090000000006' + ' ' * 4,
    segmento_u,
    '75600015        00000100000100000000000366667000000000000000000000000000000000000000000000000000000000000000000000' + ' ' * 126,
    '75699999       000001000005'
]

# Trim all lines to exactly 240 chars (ou pad se necessário)
lines = [(line + ' ' * 240)[:240] for line in lines]

with open(r'backend/json/retorno_cnab_liquidacao.txt', 'w', encoding='utf-8') as f:
    for i, line in enumerate(lines):
        print(f'Line {i+1}: {len(line)} chars')
        f.write(line)
        if i < len(lines) - 1:
            f.write('\r\n')

print('\n✅ Arquivo criado com sucesso!')
