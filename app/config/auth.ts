import { Amplify } from 'aws-amplify';

const authConfig = {
  Auth: {
    Cognito: {
      userPoolId: import.meta.env.VITE_USER_POOL_ID || '',
      userPoolClientId: import.meta.env.VITE_USER_POOL_CLIENT_ID || '',
      identityPoolId: import.meta.env.VITE_IDENTITY_POOL_ID || '',
      loginWith: {
        oauth: {
          domain: import.meta.env.VITE_OAUTH_DOMAIN || '',
          scopes: ['email', 'profile', 'openid'],
          redirectSignIn: [
            import.meta.env.NODE_ENV === 'production'
              ? `https://${import.meta.env.VITE_DOMAIN}/auth/callback`
              : 'http://localhost:3000/auth/callback',
          ],
          redirectSignOut: [
            import.meta.env.NODE_ENV === 'production'
              ? `https://${import.meta.env.VITE_DOMAIN}`
              : 'http://localhost:3000',
          ],
          responseType: 'code' as const,
        },
      },
    },
  },
};

Amplify.configure(authConfig);

export default authConfig;
