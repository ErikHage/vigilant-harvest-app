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
import { PkceSignOnError } from "@feral-auth/pkce-client";
import { FrAlert, FrBtn, FrInline, FrPage, FrSpinner, FrText } from "@feral-auth/vue-components";

import { useAuthenticationStore } from "@/store";
import { views } from "@/utils/constants";
import { takeDestination } from "@/utils/sign-on-destination";

// What feral-authentication's OAuth errors mean to the user
const refusals = {
  access_denied: "you don't have access to Vigilant Harvest",
};

// Why the sign-on failed, by the PkceSignOnError's reason
const failures = {
  refused: error => `feral-authentication refused: ${refusals[error.error] ?? error.error}`,
  unknown_request: () => 'this answer is not for a sign-on this tab started',
  no_code: () => 'feral-authentication sent no code',
  rejected: () => 'the code was refused',
  unavailable: () => "feral-authentication couldn't be reached",
};

/**
 * Where feral-authentication sends the browser back to, after signing on with
 * PKCE: with a code to redeem, or an error. @feral-auth/pkce-client redeems the
 * code only for the request this tab made, and only once.
 */
export default {
  name: 'CallbackPage',

  components: { FrAlert, FrBtn, FrInline, FrPage, FrSpinner, FrText },

  data: () => ({
    failure: null,
  }),

  methods: {
    ...mapActions(useAuthenticationStore, [
      'completeSignOn',
      'startSignOn',
    ]),

    async finishSignOn() {
      try {
        await this.completeSignOn(window.location.search);
      } catch (err) {
        const describe = err instanceof PkceSignOnError ? failures[err.reason] : undefined;
        this.failure = describe?.(err) ?? 'something went wrong';
        return;
      }
      // Replaced, so Back doesn't return to a used code
      await this.$router.replace(takeDestination() ?? views.dashboard.path);
    },
  },

  mounted() {
    this.finishSignOn();
  },
}
</script>
