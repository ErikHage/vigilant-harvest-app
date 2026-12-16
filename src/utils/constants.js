export const applicationId = import.meta.env.VITE_APPLICATION_ID;
export const assetBasePath = import.meta.env.VITE_ASSET_BASE_PATH;

export const feralAuthenticationAppUrl = import.meta.env.VITE_AUTH_APP_BASE_URL;

// The application's registered redirect URI, for signing on with PKCE
export const pkceRedirectUri = import.meta.env.VITE_PKCE_REDIRECT_URI;

export const feralAuthenticationServiceUrl = {
    v0: import.meta.env.VITE_AUTH_SERVICE_V0_BASE_URL,
};

export const vigilantHarvestServiceUrl = {
    v0: import.meta.env.VITE_VIGILANT_HARVEST_SERVICE_V0_BASE_URL,
};

export const views = {
    login:  {
        name: 'Login',
        path: '/',
    },
    landing: {
        name: 'LandingPage',
        path: '/landing',
    },
    // Where feral-authentication sends a PKCE sign-on back to
    callback: {
        name: 'CallbackPage',
        path: '/callback',
    },
    dashboard: {
        name: 'DashboardPage',
        path: '/dashboard',
        children: {
            default: {
                name: 'DashboardDefaultPage',
                path: '',
            },
            garden: {
                name: 'Garden',
                path: 'garden',
            },
            journal: {
                name: 'Journal',
                path: 'journal',
            },
            activityLog: {
                name: 'ActivityLog',
                path: 'activity-log',
            },
            planning: {
                name: 'Planning',
                path: 'planning',
            },
            categories: {
                name: 'PlantCategoriesPage',
                path: 'categories',
            },
            activitySchedules: {
                name: 'ActivitySchedulesPage',
                path: 'activity-schedules',
                details: {
                    name: 'ActivityScheduleDetailsPage',
                    path: 'activity-schedules/:activityScheduleId',
                },
            },
            plants: {
                name: 'PlantsPage',
                path: 'plants',
                details: {
                    name: 'PlantDetailsPage',
                    path: 'plants/:plantId/details',
                },
                edit: {
                    name: 'PlantEditPage',
                    path: 'plants/:plantId/edit',
                },
            },
            plots: {
                name: 'PlotsPage',
                path: 'plots',
            },
            maps: {
                name: 'MapsPage',
                path: 'maps',
                details: {
                    name: 'MapDetailsPage',
                    path: 'maps/:mapId',
                },
                edit: {
                    name: 'MapEditPage',
                    path: 'maps/:mapId/edit',
                },
            },
            years: {
                name: 'PlantingYearsPage',
                path: 'planting-years',
                details: {
                    name: 'PlantingYearDetailsPage',
                    path: 'planting-years/:year',
                },
                add: {
                    name: 'AddPlantingYearPage',
                    path: 'planting-years/add',
                },
            },
            plantings: {
                name: 'PlantingsPage',
                path: 'plantings',
                details: {
                    name: 'PlantingDetailsPage',
                    path: 'plantings/:plantingId/details',
                },
            },
            harvests: {
                name: 'HarvestsPage',
                path: 'harvests',
            },
            stats: {
                name: 'HarvestStatsPage',
                path: 'stats',
            },
            // any other path under the dashboard, behind the guard
            notFound: {
                name: 'DashboardNotFound',
                path: ':pathMatch(.*)*',
            },
        },
    },
    // any other path
    notFound: {
        name: 'NotFound',
        path: '/:pathMatch(.*)*',
    },
};
