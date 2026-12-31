import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-logout-goodbye', standalone: true,
  template: `<main class="goodbye"><div class="goodbye-card"><img src="assets/icons/logo_pixels.png" alt="Inventario Pixels" class="goodbye-logo"><h1>{{ greeting }}</h1><p>Gracias por confiar en Inventario Pixels.</p><div class="progress"><span></span></div></div></main>`,
  styles: [`:host{display:block;min-height:100vh}.goodbye{min-height:100vh;display:grid;place-items:center;background:linear-gradient(135deg,#342049,#4b2d69 55%,#241632);color:#fff;padding:24px;box-sizing:border-box}.goodbye-card{text-align:center;animation:fade .7s ease both}.goodbye-logo{width:min(260px,60vw);height:auto;filter:drop-shadow(0 10px 24px rgba(0,0,0,.2));animation:logo .8s ease both}h1{margin:28px 0 10px;font-size:clamp(24px,4vw,38px)}p{margin:0;color:rgba(255,255,255,.84);font-size:16px}.progress{width:min(280px,70vw);height:4px;margin:32px auto 0;border-radius:4px;background:rgba(255,255,255,.2);overflow:hidden}.progress span{display:block;width:0;height:100%;background:#fff;animation:progress 3s linear forwards}@keyframes fade{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}@keyframes logo{from{opacity:0;transform:scale(.92)}to{opacity:1;transform:scale(1)}}@keyframes progress{to{width:100%}}`]
})
export class LogoutGoodbyeComponent implements OnInit, OnDestroy {
  greeting = '¡Hasta pronto!'; private timer?: ReturnType<typeof setTimeout>;
  constructor(private router: Router) {}
  ngOnInit(): void { const username = (history.state?.username as string | undefined)?.trim(); if (username) this.greeting = `¡Hasta pronto, ${username}!`; this.timer = setTimeout(() => this.router.navigateByUrl('/login', { replaceUrl: true }), 3000); }
  ngOnDestroy(): void { if (this.timer) clearTimeout(this.timer); }
}
