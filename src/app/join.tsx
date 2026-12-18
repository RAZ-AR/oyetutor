// /join?code=... — ребёнок без Telegram открывает семейную ссылку в браузере.
import { useState } from 'react';
import { TextInput } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { joinByCode } from '../lib/api';
import { Button, C, ErrorText, H1, P, Screen } from '../ui';

export default function Join() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const join = async () => {
    setBusy(true);
    try {
      await joinByCode(code ?? '', name.trim());
      router.replace('/');
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Screen>
      <H1>Привет!</H1>
      <P>Родитель пригласил тебя в ¡Oye Tutor!. Как тебя зовут?</P>
      <TextInput
        accessibilityLabel="Имя"
        value={name}
        onChangeText={setName}
        style={{ borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 12, fontSize: 16 }}
      />
      <ErrorText>{error}</ErrorText>
      <Button title="Начать" busy={busy} onPress={join} />
    </Screen>
  );
}
