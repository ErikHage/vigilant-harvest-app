import {createRouter, createWebHistory} from 'vue-router';

import {useAuthenticationStore} from "@/store";
import {views} from '@/utils/constants';

import LandingPage from "@/components/views/LandingPage.vue";
import LoginPage from "@/components/views/LoginPage.vue";
import CallbackPage from "@/components/views/CallbackPage.vue";
import DashboardPage from "@/components/views/DashboardPage.vue";
import DashboardDefaultPage from "@/components/views/dashboard/DashboardDefaultPage.vue";
import PlantsPage from "@/components/views/dashboard/plants/PlantsPage.vue";
import PlantEditPage from "@/components/views/dashboard/plants/PlantEditPage.vue";
import PlotsPage from "@/components/views/dashboard/plots/PlotsPage.vue";
import MapsPage from "@/components/views/dashboard/maps/MapsPage.vue";
import MapDetailsPage from "@/components/views/dashboard/maps/MapDetailsPage.vue";
import MapEditPage from "@/components/views/dashboard/maps/MapEditPage.vue";
import PlantingsPage from "@/components/views/dashboard/plantings/PlantingsPage.vue";
import GardenPage from "@/components/views/dashboard/garden/GardenPage.vue";
import HarvestsPage from "@/components/views/dashboard/harvests/HarvestsPage.vue";
import HarvestStatsPage from "@/components/views/dashboard/stats/HarvestStatsPage.vue";
import PlantDetailsPage from "@/components/views/dashboard/plants/PlantDetailsPage.vue";
import PlantingDetailsPage from "@/components/views/dashboard/plantings/PlantingDetailsPage.vue";
import PlanningPage from "@/components/views/dashboard/planning/PlanningPage.vue";
import GardenJournalPage from "@/components/views/dashboard/garden/GardenJournalPage.vue";
import GardenActivityLogPage from "@/components/views/dashboard/garden/GardenActivityLogPage.vue";
import PlantingYearsPage from "@/components/views/dashboard/years/PlantingYearsPage.vue";
import PlantingYearDetailsPage from "@/components/views/dashboard/years/PlantingYearDetailsPage.vue";
import AddPlantingYearPage from "@/components/views/dashboard/years/AddPlantingYearPage.vue";
import PlantCategoriesPage from "@/components/views/dashboard/admin/PlantCategoriesPage.vue";
import ActivitySchedulesPage from "@/components/views/dashboard/admin/ActivitySchedulesPage.vue";
import ActivityScheduleDetailsPage from "@/components/views/dashboard/admin/ActivityScheduleDetailsPage.vue";
import NotFoundPage from "@/components/views/NotFoundPage.vue";
import { rememberDestination } from "@/utils/sign-on-destination";

const routes = [
    {
        path: views.login.path,
        name: views.login.name,
        component: LoginPage,
        meta: {
            requiresAuthenticated: false,
        },
    },
    {
        path: views.landing.path,
        name: views.landing.name,
        component: LandingPage,
        meta: {
            requiresAuthenticated: false,
        },
    },
    {
        path: views.callback.path,
        name: views.callback.name,
        component: CallbackPage,
        meta: {
            requiresAuthenticated: false,
        },
    },
    {
        path: views.dashboard.path,
        name: views.dashboard.name,
        component: DashboardPage,
        meta: {
            requiresAuthenticated: true,
        },
        children: [
            {
                path: views.dashboard.children.default.path,
                name: views.dashboard.children.default.name,
                component: DashboardDefaultPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
            {
                path: views.dashboard.children.garden.path,
                name: views.dashboard.children.garden.name,
                component: GardenPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
            {
                path: views.dashboard.children.journal.path,
                name: views.dashboard.children.journal.name,
                component: GardenJournalPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
            {
                path: views.dashboard.children.activityLog.path,
                name: views.dashboard.children.activityLog.name,
                component: GardenActivityLogPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
            {
                path: views.dashboard.children.planning.path,
                name: views.dashboard.children.planning.name,
                component: PlanningPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
            {
                path: views.dashboard.children.activitySchedules.path,
                name: views.dashboard.children.activitySchedules.name,
                component: ActivitySchedulesPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
            {
                path: views.dashboard.children.activitySchedules.details.path,
                name: views.dashboard.children.activitySchedules.details.name,
                component: ActivityScheduleDetailsPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
            {
                path: views.dashboard.children.plants.path,
                name: views.dashboard.children.plants.name,
                component: PlantsPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
            {
                path: views.dashboard.children.categories.path,
                name: views.dashboard.children.categories.name,
                component: PlantCategoriesPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
            {
                path: views.dashboard.children.plants.details.path,
                name: views.dashboard.children.plants.details.name,
                component: PlantDetailsPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
            {
                path: views.dashboard.children.plants.edit.path,
                name: views.dashboard.children.plants.edit.name,
                component: PlantEditPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
            {
                path: views.dashboard.children.plots.path,
                name: views.dashboard.children.plots.name,
                component: PlotsPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
            {
                path: views.dashboard.children.maps.path,
                name: views.dashboard.children.maps.name,
                component: MapsPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
            {
                path: views.dashboard.children.maps.details.path,
                name: views.dashboard.children.maps.details.name,
                component: MapDetailsPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
            {
                path: views.dashboard.children.maps.edit.path,
                name: views.dashboard.children.maps.edit.name,
                component: MapEditPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
            {
                path: views.dashboard.children.years.path,
                name: views.dashboard.children.years.name,
                component: PlantingYearsPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
            {
                path: views.dashboard.children.years.add.path,
                name: views.dashboard.children.years.add.name,
                component: AddPlantingYearPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
            {
                path: views.dashboard.children.years.details.path,
                name: views.dashboard.children.years.details.name,
                component: PlantingYearDetailsPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
            {
                path: views.dashboard.children.plantings.path,
                name: views.dashboard.children.plantings.name,
                component: PlantingsPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
            {
                path: views.dashboard.children.plantings.details.path,
                name: views.dashboard.children.plantings.details.name,
                component: PlantingDetailsPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
            {
                path: views.dashboard.children.harvests.path,
                name: views.dashboard.children.harvests.name,
                component: HarvestsPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
            {
                path: views.dashboard.children.stats.path,
                name: views.dashboard.children.stats.name,
                component: HarvestStatsPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
            {
                path: views.dashboard.children.notFound.path,
                name: views.dashboard.children.notFound.name,
                component: NotFoundPage,
                meta: {
                    requiresAuthenticated: true,
                },
            },
        ],
    },
    {
        path: views.notFound.path,
        name: views.notFound.name,
        component: NotFoundPage,
        meta: {
            requiresAuthenticated: false,
        },
    },
];

const router = createRouter({
    history: createWebHistory('/apps/vigilant-harvest/'),
    routes,
});

router.beforeEach(async (to /*, from */) => {
    const authenticationStore = useAuthenticationStore();
    const requiresAuthenticated = to.matched.some(record => record.meta.requiresAuthenticated);

    if (requiresAuthenticated) {
        if (authenticationStore.isAuthenticated) {
            return;
        }

        if (await authenticationStore.tokenPresent()) {
            await authenticationStore.verifyToken();
            if (authenticationStore.isAuthenticated) {
                return;
            }
        }

        console.log('sending you back to Landing');
        // to return to once signed on
        rememberDestination(to.fullPath);
        return {name: 'LandingPage'};
    }
});

export default router;
