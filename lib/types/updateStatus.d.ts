export declare const PACKAGE_NAME = "dsh-tab-bar";
export declare const UPDATE_ROUTE = "/api/dsh-tab-bar/update";
export type PluginUpdate = {
    status: 'update_available' | 'release_pending' | 'up_to_date' | 'latest_unstable';
    currentVersion: string;
    latestVersion: string;
} | {
    status: 'unpublished' | 'unreachable';
    currentVersion: string;
};
