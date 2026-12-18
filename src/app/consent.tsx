import { useEffect, useState } from 'react';
import { Pressable, Switch, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { DECISIONS, normalizeDecisions } from '../consent';
import { restore, saveConsent } from '../lib/api';
import { Button, C, ErrorText, H1, Loading, P, Screen } from '../ui';

export default function Consent() {
  const [ready, setReady] = useState(false);
  const [childName, setChildName] = useState('');
  const [year, setYear] = useState('');
  const [decisions, setDecisions] = useState(normalizeDecisions({}));
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    restore().then((me) => {
      if (me?.user?.role !== 'parent') return router.replace('/');
      if (me.consent) {
        setChildName(me.consent.child_name);
        setYear(String(me.consent.child_birth_year));
        setDecisions(normalizeDecisions(me.consent.decisions));
      }
      setReady(true);
    }, (e) => { setError(e.message); setReady(true); });
  }, []);

  if (!ready) return <Loading />;

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await saveConsent({ childName, childBirthYear: Number(year), decisions, confirmed });
      router.replace('/');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <H1>Разрешение родителя</H1>
      <P>¡Oye Tutor! — приложение для детей 10–17 лет: ребёнок объясняет тему ИИ-персонажу и так сам лучше её понимает.</P>

      <Field label="Имя ребёнка" value={childName} onChangeText={setChildName} />
      <Field label="Год рождения" value={year} onChangeText={setYear} keyboardType="number-pad" placeholder="например, 2013" />

      <P>По каким вопросам решаете вы? Включённое ребёнок не сможет поменять сам.</P>
      {DECISIONS.map((d) => (
        <View key={d.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderColor: C.line, paddingVertical: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, color: C.text }}>{d.title}</Text>
            <Text style={{ color: C.muted }}>{d.hint}</Text>
          </View>
          <Switch
            accessibilityLabel={d.title}
            value={decisions[d.key]}
            onValueChange={(v) => setDecisions({ ...decisions, [d.key]: v })}
          />
        </View>
      ))}

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: confirmed }}
        onPress={() => setConfirmed(!confirmed)}
        style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingVertical: 8 }}
      >
        <Text style={{ fontSize: 20 }}>{confirmed ? '☑' : '☐'}</Text>
        <Text style={{ flex: 1, fontSize: 16, color: C.text }}>
          Подтверждаю: я родитель или законный представитель ребёнка, разрешаю ему пользоваться ¡Oye Tutor! и соглашаюсь на обработку его данных.
        </Text>
      </Pressable>

      <ErrorText>{error}</ErrorText>
      <Button title="Разрешить и получить ссылку для ребёнка" busy={busy} onPress={submit} />
    </Screen>
  );
}

function Field({ label, ...props }: { label: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: C.muted }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        style={{ borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 12, fontSize: 16, color: C.text }}
        {...props}
      />
    </View>
  );
}
