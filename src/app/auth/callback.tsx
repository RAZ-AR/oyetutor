// Сюда Telegram возвращает после входа в PWA (redirect_uri, указан в BotFather).
import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { finishTelegramLogin } from '../../lib/api';
import { Button, ErrorText, Loading, Screen } from '../../ui';

export default function Callback() {
  const { code, state, error: tgError } = useLocalSearchParams<{ code?: string; state?: string; error?: string }>();
  const [error, setError] = useState(tgError ? 'Вход отменён' : !code || !state ? 'Нет данных входа, попробуйте ещё раз' : '');

  useEffect(() => {
    if (!code || !state) return;
    finishTelegramLogin(code, state).then(() => router.replace('/'), (e) => setError(e.message));
  }, [code, state]);

  if (!error) return <Loading />;
  return (
    <Screen>
      <ErrorText>{error}</ErrorText>
      <Button title="На главную" onPress={() => router.replace('/')} />
    </Screen>
  );
}
