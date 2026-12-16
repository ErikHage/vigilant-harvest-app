<template>
  <fr-page title="Signing on" max-width="600">
    <fr-alert v-if="failure" color="danger" title="Couldn't sign you on">
      {{ failure }}
      <template #action>
        <fr-btn @click="startSignOn">Sign on again</fr-btn>
      </template>
    </fr-alert>
    <fr-inline v-else>
      <fr-spinner></fr-spinner>
      <fr-text>Signing you on…</fr-text>
    </fr-inline>
  </fr-page>
</template>

<script>
import { mapActions } from "pinia";
import { FrAlert, FrBtn, FrInline, FrPage, FrSpinner, FrText } from "@feral-auth/vue-components";

import { useAuthenticationStore } from "@/store";
import { views } from "@/utils/constants";
import { takeDestination } from "@/utils/sign-on-destination";
import { takeSignOnRequest } from "@/utils/pkce";

// What feral-authentication's OAuth errors mean to the user
const reasons = {
  access_denied: "you don't have access to Vigilant Harvest",
};

/**
 * Where feral-authentication sends the browser back to, after signing on with
 * PKCE: with a code to redeem, or an error. The code is redeemed only with the
 * verifier of the request this tab made, and only when the state matches it.
 */
export default {
  name: 'CallbackPage',

  components: { FrAlert, FrBtn, FrInline, FrPage, FrSpinner, FrText },

  data: () => ({
    failure: null,
  }),

  methods: {
    ...mapActions(useAuthenticationStore, [
      'authenticateWithCode',
      'startSignOn',
    ]),

    async completeSignOn() {
      const { code, state, error } = this.$route.query;
      // Taken whatever the answer, so the request can't be used again
      const verifier = takeSignOnRequest(state);

      if (error) {
        this.failure = `feral-authentication refused: ${reasons[error] ?? error}`;
        return;
      }
      if (!verifier) {
        this.failure = 'this answer is not for a sign-on this tab started';
        return;
      }
      if (typeof code !== 'string' || code === '') {
        this.failure = 'feral-authentication sent no code';
        return;
      }
      if (!(await this.authenticateWithCode(code, verifier))) {
        this.failure = 'the code was refused';
        return;
      }
      // Replaced, so Back doesn't return to a used code
      await this.$router.replace(takeDestination() ?? views.dashboard.path);
    },
  },

  mounted() {
    this.completeSignOn();
  },
}
</script>
