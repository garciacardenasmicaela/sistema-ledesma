import { Injectable } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

/** Título de la pestaña: "Pagos · Complejo Deportivo Ledesma" */
@Injectable()
export class TituloStrategy extends TitleStrategy {
  constructor(private readonly title: Title) {
    super();
  }
  override updateTitle(estado: RouterStateSnapshot) {
    const t = this.buildTitle(estado);
    this.title.setTitle(t ? `${t} · Complejo Deportivo Ledesma` : 'Sistema de gestión · Complejo Deportivo Ledesma');
  }
}
