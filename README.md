# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Mobile web build

Run `npm ci` and `npx expo export --platform web` with the public API URL and Google client ID for the target environment. The export contains `dist/client` and `dist/server` because Expo Router uses server output.

## Native push notifications

- Android uses package `vn.fptu.xperience.mobile`. Set `GOOGLE_SERVICES_JSON` to the Firebase client configuration file for that package and upload the matching FCM v1 credential to the existing Expo project through EAS Credentials.
- iOS uses bundle ID `vn.fptu.xperience.mobile`. Configure the APNs credential through EAS Credentials and provision the test device for an internal build.
- Use the `preview` EAS profile for a device build. Enable `MOBILE_PUSH_ENABLED=true` on the deployed NotificationService after provider setup.
- Sign in on the device, enable notifications from the inbox, and send a notification for a test activity to that account. Repeat while the app is open, in the background, and after removing it from recents. Tap each banner and verify the activity and inbox read state. On Android, use the recent-apps screen for the cold-start test because Force stop changes how the OS delivers notifications.

See [Expo push setup](https://docs.expo.dev/push-notifications/push-notifications-setup/) and [FCM credentials](https://docs.expo.dev/push-notifications/fcm-credentials/).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
