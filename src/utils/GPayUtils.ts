import { AppLauncher } from '@capacitor/app-launcher';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Toast } from '@capacitor/toast';

export const GPayUtils = {
    // 1. Open GPay
    openGPay: async () => {
        const packageName = "com.google.android.apps.nbu.paisa.user";
        try {
            // Check if installed (Android)
            const { value } = await AppLauncher.canOpenUrl({ url: packageName });
            // Note: canOpenUrl with package name usually requires scheme or specific config.
            // A common workaround for specific app launch is relying on intent scheme:
            // intent://#Intent;scheme=upi;package=com.google.android.apps.nbu.paisa.user;end
            // Or just try opening it.

            await AppLauncher.openUrl({ url: `android-app://${packageName}` }).catch(async () => {
                // Fallback: Try generic UPI or PlayStore
                await AppLauncher.openUrl({ url: `https://play.google.com/store/apps/details?id=${packageName}` });
            });
        } catch (e) {
            console.error("GPay Launch Error", e);
            await Toast.show({
                text: 'Could not open GPay. Opening Play Store.'
            });
            await AppLauncher.openUrl({ url: `https://play.google.com/store/apps/details?id=${packageName}` });
        }
    },

    // 2. Save QR Code
    saveQRCode: async (qrPath: string) => {
        try {
            // Fetch asset as blob/base64
            const response = await fetch(qrPath);
            const blob = await response.blob();

            // Convert to Base64
            const reader = new FileReader();
            reader.readAsDataURL(blob);
            reader.onloadend = async () => {
                const base64data = reader.result as string;
                // Write to Documents
                try {
                    await Filesystem.writeFile({
                        path: 'BagavathMission_QR.jpg',
                        data: base64data.split(',')[1],
                        directory: Directory.Documents
                    });
                    await Toast.show({
                        text: 'QR Code Saved to Documents',
                        duration: 'long'
                    });
                } catch (e) {
                    console.error("Write Failed", e);
                    await Toast.show({ text: 'Failed to Save to Documents' });
                }
            };
            return true;
        } catch (e) {
            console.error("Save Error", e);
            await Toast.show({ text: 'Failed to Save Image' });
            return false;
        }
    }
};
