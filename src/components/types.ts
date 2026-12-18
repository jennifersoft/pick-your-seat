export const MEMBER_NAMES = {
    DAVID: 'david',
    KEVIN: 'kevin',
    YOHA: 'yoha',
    ALVIN: 'alvin',
    RYAN: 'ryan',
    ARBERT: 'albert',
    ARNOLD: 'arnold',
    CHALSE: 'chalse',
    SAM: 'sam',
    AARON: 'aaron',
    AIDEN: 'aiden',
    POTATO: 'potato',
    TAYLOR: 'taylor'
} as const;

export const EVENT_CARD = {
    WATER: 'loadOfWater',
    SEASON: 'season',
    INDEPENDENT: 'independent',
    TREE: 'slaveOfTree',
    SUN: 'sun',
    CENTER: 'rndCenter'
} as const;

export const NAMES = Object.values(MEMBER_NAMES).sort();

export type MemberName = (typeof MEMBER_NAMES)[keyof typeof MEMBER_NAMES];
export type Card = (typeof EVENT_CARD)[keyof typeof EVENT_CARD];

export enum MemberStep {
    Ready = 0,
    Finding = 1,
    Found = 2
}

export enum SceneStep {
    Intro = 0,
    Office = 1
}

export function memberLabel(name: MemberName) {
    return name.charAt(0).toUpperCase() + name.slice(1);
}

// Physical IDs run top to bottom on the left, then the right, then the printer desk.
// Keep them stable for the walk routes, assignments and event cards.
const seatNumbers = ['13', '12', '11', '10', '09', '08', '01', '02', '03', '04', '05', '06', '07'];

export function seatNumber(id: number) {
    return seatNumbers[id]!;
}
