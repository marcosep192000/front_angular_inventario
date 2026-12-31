import { EnvasesService } from '../../../pages/envases/envases.service';
import { CommonModule } from '@angular/common';
import { Component, Input, OnInit } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatIconModule } from '@angular/material/icon';

import { IconComponent } from "../icon/icon.component";
import { TokenService } from '../../../services/token.service';
import { AdministracionService } from '../../../services/administracion.service';
import { UiRefreshService } from '../../../services/ui-refresh.service';
import { LicenseService } from '../../../services/license.service';
import { LICENSE_USABLE } from '../../../interfaces/license';

@Component({
    selector: 'app-vertical-menu',
    standalone: true,
    imports: [
        CommonModule,
        RouterLink,
        RouterLinkActive,
        MatProgressSpinnerModule,
        MatIconModule,
        IconComponent
    ],
    templateUrl: './vertical-menu.component.html',
    styleUrl: './vertical-menu.component.css'
})
export class VerticalMenuComponent implements OnInit {

    @Input()
    collapsed = false;

    username!: any;
    roles!: any;

    activeMenu: string | null = null;
    logoSrc: string | null = null;
    businessType: string | null = null;
    businessSegment: string | null = null;
    licenseUsable = false;

    constructor(
        readonly envases: EnvasesService,
        private tokenService: TokenService,
        private administracionService: AdministracionService,
        private licenseService: LicenseService,
        private uiRefresh: UiRefreshService
    ) { }

    ngOnInit(): void {

        this.username = this.tokenService.getUserName();
        this.roles = this.tokenService.getAuthorities();

        console.log('Usuario:', this.username);
        console.log('Roles:', this.roles);
        this.cargarLogo();
        this.cargarPerfilEmpresa();
        this.licenseService.obtenerEstado().subscribe({ next: s => this.licenseUsable = LICENSE_USABLE.includes(s.status), error: () => this.licenseUsable = false });
        this.uiRefresh.logoActualizado$.subscribe(() => this.cargarLogo());

    }

    onOut(): void {

        this.envases.consultar(false).subscribe();
        this.tokenService.logOut();

    }

    toggleMenu(menu: string): void {

        if (this.collapsed) {
            return;
        }

        this.activeMenu =
            this.activeMenu === menu
                ? null
                : menu;

    }

    isMenuOpen(menu: string): boolean {

        if (this.collapsed) {
            return false;
        }

        return this.activeMenu === menu;

    }

    private cargarLogo(): void {
        this.administracionService.obtenerLogo().subscribe({
            next: blob => this.logoSrc = URL.createObjectURL(blob),
            error: () => this.logoSrc = null
        });
    }

    private cargarPerfilEmpresa(): void {
        this.administracionService.obtenerEmpresa().subscribe({
            next: empresa => { this.businessType = empresa.businessType ?? null; this.envases.consultar(this.businessType === 'RETAIL').subscribe(); this.businessSegment = empresa.businessSegment ?? null; },
            error: () => { this.envases.consultar(false).subscribe(); this.businessType = null; this.businessSegment = null; }
        });
    }

    get esAdmin(): boolean {
        return this.roles?.some((rol: string) => rol === 'ADMIN' || rol === 'ROLE_ADMIN');
    }

    get puedeOperarGym(): boolean {
        return this.esAdmin || this.tokenService.hasPermission('GYM_RECEPCION');
    }

    puede(permission: string): boolean {
        return this.tokenService.hasPermission(permission);
    }

    get esGastronomia(): boolean {
        return this.businessType === 'GASTRONOMY';
    }

    get esGym(): boolean {
        return this.licenseUsable && this.businessType === 'FITNESS' && this.businessSegment === 'GYM'
            && (this.esAdmin || this.tokenService.hasPermission('GYM_RECEPCION') || this.tokenService.hasPermission('GYM_INSTRUCTOR'));
    }

}
