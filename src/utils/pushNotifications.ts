import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { supabase } from '@/integrations/supabase/client';

let listenersAttached = false;
let latestToken: string | null = null;
let pendingContext: {
  role: 'student' | 'admin' | 'teacher';
  studentId?: string | null;
  studentClass?: string | null;
} | null = null;

async function persistTokenToSupabase(
  token: string,
  ctx: NonNullable<typeof pendingContext>
): Promise<void> {
  try {
    await supabase.rpc('register_device_push_token', {
      p_token: token,
      p_platform: Capacitor.getPlatform(),
      p_role: ctx.role,
      p_student_id: ctx.studentId ?? null,
      p_student_class: ctx.studentClass ?? null,
    });
  } catch (err) {
    console.debug('Push token registration skipped:', err);
  }
}

/**
 * Requests Android notification permission (if needed) and registers the
 * device's Firebase Cloud Messaging (FCM) token for targeted push alerts.
 */
export async function registerAndroidPush(
  context: {
    role: 'student' | 'admin' | 'teacher';
    studentId?: string | null;
    studentClass?: string | null;
  },
  onForegroundNotification?: (title: string, body: string) => void
): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    return;
  }

  pendingContext = context;

  if (latestToken) {
    await persistTokenToSupabase(latestToken, context);
  }

  try {
    let perm = await PushNotifications.checkPermissions();
    if (perm.receive === 'prompt') {
      perm = await PushNotifications.requestPermissions();
    }
    if (perm.receive !== 'granted') {
      return;
    }

    if (!listenersAttached) {
      listenersAttached = true;

      await PushNotifications.addListener('registration', (token) => {
        latestToken = token.value;
        if (pendingContext) {
          void persistTokenToSupabase(token.value, pendingContext);
        }
      });

      await PushNotifications.addListener('registrationError', (err) => {
        console.warn('FCM registration error:', err);
      });

      await PushNotifications.addListener('pushNotificationReceived', (notification) => {
        const title = notification.title || 'Visiona Academy';
        const body = notification.body || '';
        onForegroundNotification?.(title, body);
      });
    }

    await PushNotifications.register();
  } catch (err) {
    console.debug('PushNotifications setup error:', err);
  }
}

export interface SendPushOptions {
  title: string;
  body: string;
  targetRole?: 'student' | 'admin' | 'teacher';
  targetClass?: string | null;
  studentId?: string | null;
  studentIds?: string[] | null;
  data?: Record<string, string>;
}

/**
 * Triggers the `send-push` Supabase Edge Function in the background without
 * blocking UI actions if FCM secrets aren't set yet or user has no token.
 */
export async function triggerPushNotification(options: SendPushOptions): Promise<void> {
  try {
    await supabase.functions.invoke('send-push', {
      body: {
        action: 'notify',
        ...options,
      },
    });
  } catch (err) {
    console.debug('Push dispatch skipped:', err);
  }
}
