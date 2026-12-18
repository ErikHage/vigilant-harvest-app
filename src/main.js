import { createApp } from 'vue'
// First: its styles declare the order of Vuetify's CSS layers. Loaded after
// the components' styles, the reset would outrank them
import vuetify from './plugins/vuetify'
import App from './App.vue'
import { pinia } from "@/plugins/pinia";
import { FeralComponents } from '@feral-auth/vue-components'

import { loadFonts } from './plugins/webfontloader'
import router from "@/router";
import { whenSignInEnds } from "@/api/error-handler";
import { endSignIn } from "@/utils/sign-in-ended";

const app = createApp(App);

loadFonts();
app.use(router);
app.use(vuetify);
// Field labels sit inside the fields, as Vuetify's own did, to keep forms
// short. The fields that can't (date groups, sliders) keep theirs above
app.use(FeralComponents, { labelPosition: 'inside' });
app.use(pinia);
whenSignInEnds(endSignIn);

app.mount('#app');
