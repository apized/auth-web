import { createClient } from "@apized/client";
import { serviceRegistry } from "../api/Api";
import { useMemo } from "react";

const SocialLogin = () => {

  useMemo(() => {
    const slug = decodeURIComponent(window.location.pathname.match('/auth/login/([^/]+)$')![1]);
    const code = new URLSearchParams(window.location.search).get('code') || '';
    createClient({ baseUrl: serviceRegistry.auth, credentials: 'include' })
      .endpoint('/tokens/oauth/[slug]', { slug }).request('GET', { query: { code } }).then(() => {
      window.close();
    }).catch(()=>{
      window.close();
    })
  }, []);

  return <></>;
};

export default SocialLogin;