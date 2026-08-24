import { Preferences } from "@capacitor/preferences";

// ✅ Updated to use Capacitor Preferences instead of localStorage
export const getStorePath = async () => {
    try {
        // ✅ Get data from Capacitor Preferences (instead of localStorage)
        const { value } = await Preferences.get({ key: "storeData" });
        
        if (!value) {
            return false; // No data found
        }

        const storeData = JSON.parse(value);
        
        if (!storeData || !storeData.message || !storeData.message[0]) {
            return false; // Invalid data structure
        }

        const store_id = storeData.message[0].store_id;
        const branch_id = storeData.message[0].branch_id.toLowerCase();

        return `${store_id}-${branch_id}`;
    } catch (error) {
        console.error("Error getting store path from Preferences:", error);
        return false;
    }
};

// ✅ Usage (now requires await):
// const storePath = await getStorePath();
// if (storePath) {
//     console.log("Store path:", storePath);
// }