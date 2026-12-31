export type GymMembershipStatus = 'PENDING' | 'ACTIVE' | 'CANCELLED';
export type GymMemberOperationalStatus = 'ACTIVE' | 'SCHEDULED' | 'EXPIRED' | 'PENDING' | 'NO_MEMBERSHIP';

export interface GymMemberProfile { id: number; name: string; lastName: string | null; cuit: string | null; tel: string; email: string; }

export interface GymMembership {
  membershipId: number;
  clientId: number;
  planId: number;
  planName: string;
  startDate: string;
  expiresAt: string;
  agreedPrice: number;
  status: GymMembershipStatus;
  expired: boolean;
  allActivities: boolean;
  activities: GymActivity[];
  financialStatus?: GymFinancialStatus;
}
export type GymFeeStatus = 'OPEN' | 'PARTIAL' | 'PARTIALLY_PAID' | 'PAID' | null;
export interface GymAdministrativeIndicators { outstandingBalance:number; overdueBalance:number; currentMonthCollected:number; }
export interface GymFinancialStatus { membershipId:number; feeId:number|null; financialStatus:string; feeStatus:GymFeeStatus; originalAmount:number|null; paidAmount:number|null; remainingAmount:number|null; dueDate:string|null; overdue:boolean; accessEligible:boolean; accessWarning:boolean; }

export interface GymMemberStatus {
  clientId: number;
  status: GymMemberOperationalStatus;
  membershipId: number | null;
  planName: string | null;
  startDate: string | null;
  expiresAt: string | null;
  daysRemaining: number | null;
  daysExpired: number | null;
  pendingRenewal: boolean;
  financialStatus: GymFinancialStatus | null;
}

export interface GymRejectedAccess { accessId:number; clientId:number|null; clientName:string|null; rejectedAt:string; operatorId:number; operatorName:string|null; reason:string; result:"REJECTED"; }

export interface GymAttendance {
  attendanceId: number;
  clientId: number;
  clientName: string;
  membershipId: number;
  planName: string;
  activityId: number | null;
  activityCode: string | null;
  attendedAt: string;
  operatorId: number;
  operatorName: string | null;
  repeatedEntryConfirmed: boolean;
  repeatedEntryConfirmedByUserId: number | null;
  repeatedEntryConfirmedByName: string | null;
  repeatedEntryConfirmedAt: string | null;
}
export type GymMembershipPlanKind = 'TIME_PERIOD'|'CLASS_PACKAGE';
export interface GymActivity { id:number; code:string; name:string; active:boolean; }
export interface GymActivityRequest { code:string; name:string; active:boolean; }
export interface GymMembershipPlan { id:number; name:string; durationDays:number; price:number; active:boolean; kind:GymMembershipPlanKind; classCredits:number|null; activities:GymActivity[]; }
export interface GymMembershipPayment { paymentId:number; membershipId:number; planName:string; amount:number; medioPago:MedioPago; paidAt:string; reference:string | null; membershipStatus:GymMembershipStatus; movimientoId:number; }
export type MedioPago = 'EFECTIVO'|'TRANSFERENCIA'|'DEBITO'|'PAGO_CTA_CTE'|'CREDITO'|'MERCADO_PAGO'|'CHEQUE'|'CUENTA_CORRIENTE'|'OTRO';
export interface GymMembershipRequest { planId:number; startDate?:string | null; }
export interface GymMembershipPaymentRequest { amount:number; medioPago:MedioPago; reference?:string | null; observation?:string | null; }
export interface GymMembershipPrepaymentRequest { periods:number; amount:number; medioPago:MedioPago; reference?:string | null; observation?:string | null; }
export interface GymMembershipPrepayment { paymentId:number; referenceMembershipId:number; amount:number; medioPago:MedioPago; paidAt:string; movimientoId:number; creditedAmount:number; allocations:{membershipId:number;feeId:number;amount:number}[]; }
export interface GymMembershipPrepaymentPreview { referenceMembershipId:number; periods:number; periodDetails:{membershipId:number|null;startDate:string;expiresAt:string;agreedPrice:number;paidAmount:number;remainingAmount:number;feeStatus:string;existing:boolean}[]; totalDue:number; finalExpiresAt:string; previousOutstandingAmount:number; eligible:boolean; conflict:string|null; }
export interface GymCreditBalance { walletId:number|null; availableAmount:number; movementKind:'CREDIT'|'DEBIT'|null; movementId:number|null; }
export interface GymCreditConsumptionRequest { amount:number; }
export interface GymMembershipContractRequest { dueDate:string; }
export interface GymAccessOverrideRequest { reason:string; durationMinutes:number; }
export interface GymAccessOverride { overrideId:number; membershipId:number; reason:string; durationMinutes:number; revoked:boolean; }
export type TipoIva='IVA_0'|'IVA_2_5'|'IVA_5'|'IVA_10_5'|'IVA_21'|'IVA_27'|'EXENTO'|'NO_GRAVADO'|'NO_ALCANZADO';
export type TipoFactura='FACTURA_A'|'FACTURA_B'|'FACTURA_C';
export interface GymFeeInvoiceRequest { tipoDocumento:TipoFactura; tipoIva:TipoIva; serviceFrom:string; serviceTo:string; paymentDue:string; }
export interface GymFeeFiscalDocument { feeId:number; ticketId:number|null; amount:number; iva:TipoIva|null; serviceFrom:string|null; serviceTo:string|null; paymentDue:string|null; status:'PENDING'|'PROCESSING'|'AUTHORIZED'|'REJECTED'|'RECONCILIATION_REQUIRED'|'ERROR'|null; tipoComprobante:TipoFactura|null; puntoVenta:number|null; numeroComprobante:number|null; cae:string|null; caeExpiration:string|null; result:string|null; errors:string|null; }
export interface GymMembershipPlanRequest { name: string; durationDays: number; price: number; kind:GymMembershipPlanKind; classCredits:number|null; activityIds:number[]; }
export interface GymMembershipPlanActiveRequest { active: boolean; }
export interface GymMembershipReception {
  clientId: number;
  displayName: string;
  membershipId: number;
  planName: string;
  expiresAt: string;
  status: GymMemberOperationalStatus;
}



export interface GymOverrideHistory { id:number; membershipId:number; createdAt:string; expiresAt:string; reason:string; operatorId:number; operatorName:string|null; status:'ACTIVE'|'EXPIRED'|'REVOKED'|'SCHEDULED'; revokedAt:string|null; usageCount:number; }
export interface GymOverrideHistoryPage { content:GymOverrideHistory[]; number:number; totalPages:number; totalElements:number; }

export interface GymInactiveMember { clientId:number; name:string; document:string|null; planName:string; lastAttendance:string|null; daysSinceAttendance:number|null; }
export interface GymInactivePage { content:GymInactiveMember[]; number:number; first:boolean; last:boolean; }

export interface GymRoutineExercise { id?:number; name:string; sets:number; repetitions:string; restSeconds:number; observations:string; }
export interface GymRoutineRequest { name:string; objective:string; startDate:string; status:string; exercises:GymRoutineExercise[]; }
export interface GymRoutine extends GymRoutineRequest { id:number; assignmentId:number; clientId:number; }

export interface GymRoutineCatalogItem { id:number; name:string; objective:string|null; }

export interface GymTrainingEntry { exerciseId:number; position:number; name?:string; completed:boolean; sets:number|null; repetitions:number|null; legacyRepetitions?:string|null; weightKg:number|null; observations:string; }
export interface GymTrainingRequest { assignmentId:number; sessionDate:string; observations:string; exercises:GymTrainingEntry[]; }
export interface GymTrainingSession { id:number; assignmentId:number; routineName:string; sessionDate:string; createdAt:string; operatorName:string; observations:string; exercises:GymTrainingEntry[]; }

export interface GymBodyMeasurementRequest { measurementDate:string; weightKg:number|null; waistCm:number|null; chestCm:number|null; hipCm:number|null; armCm:number|null; thighCm:number|null; observations:string; }
export interface GymBodyMeasurement extends GymBodyMeasurementRequest { id:number; weightKg:number; operatorId:number; operatorName:string; createdAt:string; }
