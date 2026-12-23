import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText, Button, ListRow, SectionCard, SegmentedControl, Sheet, TextField } from '@/components';
import { importConflicts, itemsForWeekday, parseRoutineText, weekdayShort, WEEK_ORDER } from '@/domain/routine';
import { Icon } from '@/icons';
import { useRoutine, useToast } from '@/state';
import { colors, radius, spacing } from '@/theme';

import { pickRoutineFile } from './readRoutineFile';

type RoutineImportSheetProps = {
  visible: boolean;
  onClose: () => void;
};

const MODES = ['Substituir', 'Somar'] as const;

const EXAMPLE = [
  'seg 09:00-12:00 Estudo | Teoria',
  'ter e qui 7h30 às 9h Treino | Academia',
  'seg a sex 18:00-19:00 Inglês',
  'domingo 10h-11h Planejar a semana',
].join('\n');

/**
 * Importa a rotina de um arquivo TXT/PDF ou de texto colado. O texto fica
 * editável e a prévia mostra, dia a dia, o que vai entrar e cada linha com
 * problema, antes de qualquer bloco ser salvo.
 */
export function RoutineImportSheet({ visible, onClose }: RoutineImportSheetProps) {
  const { items, replaceAll, addMany } = useRoutine();
  const { showToast } = useToast();
  const [text, setText] = useState('');
  const [source, setSource] = useState<string | undefined>(undefined);
  const [reading, setReading] = useState(false);
  const [fileError, setFileError] = useState<string | undefined>(undefined);
  /** O campo de texto está aberto, para colar ou corrigir. */
  const [writing, setWriting] = useState(false);
  const [mode, setMode] = useState<(typeof MODES)[number]>('Substituir');

  useEffect(() => {
    if (!visible) return;
    setText('');
    setSource(undefined);
    setFileError(undefined);
    setWriting(false);
    setMode('Substituir');
  }, [visible]);

  const parsed = useMemo(() => parseRoutineText(text), [text]);
  const found = parsed.items;
  const conflicts = useMemo(() => importConflicts(found, mode === 'Substituir' ? [] : items), [found, items, mode]);
  const daysWithItems = WEEK_ORDER.filter((day) => itemsForWeekday(found, day).length > 0);

  const handlePick = async () => {
    setFileError(undefined);
    setReading(true);
    // deixa o indicador aparecer antes da leitura, que roda no mesmo thread
    await new Promise((resolve) => setTimeout(resolve, 50));
    const result = await pickRoutineFile()
      .catch(() => ({ kind: 'error' as const, message: 'Não foi possível abrir o seletor. Tente novamente.' }))
      .finally(() => setReading(false));
    if (result.kind === 'error') setFileError(result.message);
    if (result.kind === 'text') {
      setText(result.text);
      setSource(result.name);
    }
  };

  const handleImport = () => {
    if (!found.length || conflicts.length || reading) return;
    const previous = items;
    if (mode === 'Substituir' || items.length === 0) replaceAll(found);
    else addMany(found);
    showToast(`${found.length} blocos importados`, () => replaceAll(previous));
    onClose();
  };

  const chevron = <Icon name="chevronRight" size={16} strokeWidth={1.8} color={colors.textDim} />;
  const filled = text.trim() !== '';
  // Com algo a corrigir, o texto aparece mesmo quando veio de um arquivo.
  const editing = writing || (filled && (found.length === 0 || parsed.errors.length > 0 || conflicts.length > 0));

  return (
    <Sheet
      visible={visible}
      title="Importar rotina"
      onClose={onClose}
      footer={
        filled ? (
          <Button
            label={
              conflicts.length > 0
                ? 'Corrija os horários sobrepostos'
                : found.length > 0
                  ? `Importar ${found.length} ${found.length === 1 ? 'bloco' : 'blocos'}`
                  : 'Importar'
            }
            onPress={handleImport}
            disabled={found.length === 0 || conflicts.length > 0 || reading}
          />
        ) : undefined
      }
    >
      {filled || writing ? null : (
        <>
          <SectionCard rows>
            <ListRow
              title={reading ? 'Lendo o arquivo…' : 'Escolher arquivo'}
              subtitle="PDF ou TXT"
              onPress={handlePick}
              leading={
                reading ? (
                  <ActivityIndicator color={colors.text} />
                ) : (
                  <Icon name="book" size={20} strokeWidth={1.6} color={colors.textMuted} />
                )
              }
              trailing={chevron}
            />
            <ListRow
              title="Colar texto"
              subtitle="De uma conversa ou anotação"
              onPress={() => setWriting(true)}
              leading={<Icon name="edit" size={20} strokeWidth={1.6} color={colors.textMuted} />}
              trailing={chevron}
            />
          </SectionCard>
          <AppText variant="caption" color="textDim">
            Você confere tudo antes de salvar.
          </AppText>
        </>
      )}

      {fileError ? (
        <AppText variant="caption" color="danger" accessibilityRole="alert" style={styles.fileError}>
          {fileError}
        </AppText>
      ) : null}

      {editing ? (
        <TextField
          label="Um bloco por linha: dia, horário e nome"
          value={text}
          onChangeText={(next) => {
            setText(next);
            // Continua aberto quando o último erro é corrigido.
            setWriting(true);
          }}
          placeholder={EXAMPLE}
          multiline
        />
      ) : null}

      {filled ? (
        <View style={styles.preview}>
          <View style={styles.summary}>
            <AppText variant="title">
              {found.length > 0
                ? `${found.length} ${found.length === 1 ? 'bloco' : 'blocos'} em ${daysWithItems.length} ${daysWithItems.length === 1 ? 'dia' : 'dias'}`
                : 'Nenhum bloco encontrado ainda'}
            </AppText>
            {source ? (
              <AppText variant="caption" color="textDim" numberOfLines={1}>
                {source}
              </AppText>
            ) : null}
          </View>

          {found.length > 0 ? (
            <SectionCard rows>
              {daysWithItems.map((day) => (
                <View key={day} style={styles.day}>
                  <AppText variant="captionMedium" color="textMuted" style={styles.dayName}>
                    {weekdayShort(day)}
                  </AppText>
                  <View style={styles.dayItems}>
                    {itemsForWeekday(found, day).map((item) => (
                      <View key={item.id} style={styles.item}>
                        <AppText variant="supporting" style={styles.itemTitle}>
                          {item.title}
                          {item.tag === 'Rotina' ? null : (
                            <AppText variant="supporting" color="textDim">
                              {` · ${item.tag}`}
                            </AppText>
                          )}
                        </AppText>
                        <AppText variant="supporting" color="textDim">
                          {item.start}–{item.end}
                        </AppText>
                      </View>
                    ))}
                  </View>
                </View>
              ))}
            </SectionCard>
          ) : null}

          {editing ? null : (
            <Button label="Corrigir o texto" variant="ghost" onPress={() => setWriting(true)} />
          )}

          {parsed.errors.length > 0 ? (
            <View style={styles.errors} accessibilityRole="alert">
              <AppText variant="captionStrong" color="danger">
                {parsed.errors.length === 1
                  ? '1 linha com problema fica de fora'
                  : `${parsed.errors.length} linhas com problema ficam de fora`}
              </AppText>
              {parsed.errors.slice(0, 20).map((error) => (
                <View key={`${error.line}-${error.text}`} style={styles.error}>
                  <AppText variant="caption" color="text">
                    Linha {error.line}: {error.reason}
                  </AppText>
                  <AppText variant="caption" color="textDim" numberOfLines={1}>
                    {error.text}
                  </AppText>
                </View>
              ))}
              <AppText variant="caption" color="textDim">
                Corrija no texto acima e a prévia atualiza na hora.
              </AppText>
            </View>
          ) : null}

          {parsed.ignored > 0 ? (
            <AppText variant="caption" color="textDim">
              {parsed.ignored === 1
                ? '1 linha sem dia e horário foi pulada (título ou anotação).'
                : `${parsed.ignored} linhas sem dia e horário foram puladas (títulos e anotações).`}
            </AppText>
          ) : null}

          {conflicts.length > 0 && (
            <AppText variant="caption" color="danger" accessibilityRole="alert">
              Horários sobrepostos. Ajuste o texto antes de importar.{'\n'}{conflicts.slice(0, 5).join('\n')}
            </AppText>
          )}
          {items.length > 0 && found.length > 0 ? (
            <View style={styles.mode}>
              <AppText variant="overlineSmall" color="textDim">
                Sua rotina atual tem {items.length} blocos
              </AppText>
              <SegmentedControl options={MODES} value={mode} onChange={setMode} />
              <AppText variant="caption" color="textDim">
                {mode === 'Substituir'
                  ? 'A rotina atual sai e entra a importada. O histórico dos dias já marcados continua.'
                  : 'Os blocos importados se somam aos que você já tem.'}
              </AppText>
            </View>
          ) : null}
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  fileError: {
    marginTop: spacing.md,
  },
  preview: {
    gap: spacing.xl,
    marginBottom: spacing.md,
  },
  summary: {
    gap: spacing.xs,
  },
  day: {
    flexDirection: 'row',
    gap: spacing.xl,
    paddingVertical: spacing.xl,
  },
  dayName: {
    width: 32,
    lineHeight: 22,
  },
  dayItems: {
    flex: 1,
    gap: spacing.sm,
  },
  item: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  itemTitle: {
    flex: 1,
  },
  errors: {
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    backgroundColor: colors.dangerSurface,
  },
  error: {
    gap: spacing.xxs,
  },
  mode: {
    gap: spacing.md,
  },
});
