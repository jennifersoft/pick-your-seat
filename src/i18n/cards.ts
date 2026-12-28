import type { Card } from '@/components/types';
import type { Locale } from '@/i18n';

const ko = {
    dialog: '자리 카드',
    confirm: '확인',
    confirmLabel: '카드 확인',
    cards: {
        independent: {
            title: '은둔자',
            body: '독립적이고 방해받지 않는 혼자만의 공간에 앉게 되었습니다. 이곳에서는 누구도 당신을 방해할 수 없습니다.'
        },
        season: {
            title: '계절의 창',
            body: '경이로운 계절의 변화를 감상할 수 있는 창밖 풍경이 아름다운 자리에 앉게 되었습니다. 지금 창밖에는 무엇이 보이나요?'
        },
        slaveOfTree: {
            title: '은둔의 식물집사',
            body: '독립적이고 방해받지 않는 혼자만의 공간에 앉게 되었습니다. 이 자리에 앉은 사람은 옆의 식물에 물을 주는 책임을 맡게 됩니다.'
        },
        sun: {
            title: '태양의 축복',
            body: '남서쪽 자리에 앉아 오전부터 오후까지 태양의 축복을 받습니다. 하지만 따스한 햇살에 나른해지기 쉬우니 유의하시길 바랍니다. 남서쪽에 앉는 사람에게는 특수 제작 블라인드 방패를 제공합니다.'
        },
        loadOfWater: {
            title: '아...이런',
            body: '물의 길에 앉게 되었습니다. 장마철 물의 범람에 유의하세요.'
        },
        rndCenter: {
            title: 'R&D의 배꼽',
            body: '3층의 배꼽 자리에 앉게 되었습니다. 사방의 소식이 드나드는 자리로 집중력이 흐트러질 수 있으니 유의하세요. 위아래로 움직이는 스탠딩 데스크를 사용할 수 있습니다.'
        }
    } satisfies Record<Card, { title: string; body: string }>
};

export const cardMessages = {
    ko,
    en: {
        dialog: 'Seat card',
        confirm: 'Got it',
        confirmLabel: 'Got it',
        cards: {
            independent: {
                title: 'The Hermit',
                body: 'A little hideaway of your own. Settle in and enjoy some uninterrupted peace and quiet.'
            },
            season: {
                title: 'A Window on the Seasons',
                body: 'From the first blossoms to the first snow, you’ve got a front-row seat. What’s outside your window today?'
            },
            slaveOfTree: {
                title: 'The Secret Plant Parent',
                body: 'A quiet corner all to yourself. Well, almost. Your leafy neighbor is counting on you for water.'
            },
            sun: {
                title: 'Here Comes the Sun',
                body: 'A southwest-facing seat means sunshine all day, with a chance of naps. Too bright? Deploy your secret weapon — the blinds.'
            },
            loadOfWater: {
                title: 'Uh-oh…',
                body: 'When the summer rains roll in, the water heads straight for your desk. Keep those feet dry!'
            },
            rndCenter: {
                title: 'The Heart of R&D',
                body: 'All the office news passes through here. Good luck staying focused! The upside? You get a standing desk.'
            }
        }
    }
} satisfies Record<Locale, typeof ko>;
