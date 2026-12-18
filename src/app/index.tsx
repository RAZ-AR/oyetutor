import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { DECISIONS } from '../consent';
import { inviteLinks, logout, micTestUrl, restore, startTelegramLogin, tgWebApp, type Me } from '../lib/api';
import { Button, C, ErrorText, H1, Loading, P, Screen } from '../ui';

export default function Home() {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    restore().then(setMe, (e) => { setError(e.message); setMe(null); });
  }, []);

  useEffect(() => {
    if (me?.user?.role === 'parent' && !me.consent) router.replace('/consent');
  }, [me]);

  if (me === undefined) return <Loading />;
  if (!me?.user) return <Login error={error} />;
  if (me.user.role === 'child') return <ChildHome me={me} />;
  if (!me.consent) return <Loading />;
  return <ParentHome me={me} />;
}

function Login({ error }: { error: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Screen>
      <H1>¡Oye Tutor!</H1>
      <P>Ты объясняешь тему, а твой ИИ-друг учится и путается. Помоги разобраться!</P>
      <ErrorText>{error}</ErrorText>
      {tgWebApp() && error ? <Button title="Попробовать снова" onPress={() => location.reload()} /> : null}
      {!tgWebApp() && (
        <Button title="Войти через Telegram" busy={busy} onPress={() => { setBusy(true); startTelegramLogin().catch(() => setBusy(false)); }} />
      )}
      <P muted>Взрослые входят через Telegram и дают разрешение для ребёнка. Ребёнку нужна семейная ссылка от родителя.</P>
    </Screen>
  );
}

function ParentHome({ me }: { me: Me }) {
  const links = inviteLinks(me.family!.invite_code!);
  const mine = DECISIONS.filter((d) => me.consent!.decisions[d.key]);
  return (
    <Screen>
      <H1>Семья {me.consent!.child_name}</H1>
      <P>Отправьте ребёнку одну из ссылок:</P>
      <LinkRow label="В Telegram" url={links.telegram} />
      <LinkRow label="В браузере (без Telegram)" url={links.web} />
      <P>Вы решаете сами:</P>
      {mine.length ? mine.map((d) => <P key={d.key}>• {d.title}</P>) : <P muted>ничего, ребёнок решает сам</P>}
      <Button title="Изменить разрешения" secondary onPress={() => router.push('/consent')} />
      <Button title="Выйти" secondary onPress={() => { logout(); location.reload(); }} />
    </Screen>
  );
}

function LinkRow({ label, url }: { label: string; url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <View style={{ gap: 6, borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 12 }}>
      <Text style={{ color: C.muted }}>{label}</Text>
      <Text selectable style={{ color: C.text }}>{url}</Text>
      <Button title={copied ? 'Скопировано' : 'Скопировать'} secondary
        onPress={() => navigator.clipboard.writeText(url).then(() => setCopied(true))} />
    </View>
  );
}

function ChildHome({ me }: { me: Me }) {
  return (
    <Screen>
      <H1>Привет{me.user?.display_name ? `, ${me.user.display_name}` : ''}!</H1>
      <P>Скоро здесь появятся Эвиа, Оми и Аэли: выбери, кого будешь учить.</P>
      <Button title="Проверить микрофон" secondary onPress={() => location.assign(micTestUrl())} />
    </Screen>
  );
}
