export const GODS = {
	thunder: { name: '뇌공', title: '벼락의 신', glyph: '雷', color: '#ffe14a', hex: 0xffe14a, say: '하늘의 북을 울려 주마. 저승의 어둠도 벼락 앞에선 대낮이니라!' },
	water: { name: '용왕', title: '사해의 주인', glyph: '水', color: '#4ab8ff', hex: 0x4ab8ff, say: '물은 아래로만 흐르지 않는다. 거슬러 오르거라, 바리야.' },
	fire: { name: '화덕진군', title: '불의 신', glyph: '火', color: '#ff7a35', hex: 0xff7a35, say: '생명수를 지키는 데 불이라니, 우습지? 허나 태워야 할 것이 많구나.' },
	ice: { name: '동장군', title: '겨울의 장수', glyph: '氷', color: '#a8f0ff', hex: 0xa8f0ff, say: '서두르지 마라. 적의 발을 얼리면 시간은 네 편이다.' },
	mountain: { name: '산신', title: '백두의 호랑이', glyph: '山', color: '#7dff8a', hex: 0x7dff8a, say: '호랑이는 한 번에 문다. 숨을 고르고, 급소를 노려라.' },
};
export const RAR = [ { n: '일반', c: '#cfd6e6', m: 1 }, { n: '희귀', c: '#5ab4ff', m: 1.4 }, { n: '영웅', c: '#c77bff', m: 1.85 } ];
export const SLOTS = { attack: '공격', special: '특수', dash: '질주', cast: '부적' };
const fx = {
	thunder: m => `벼락이 근처 적 2명에게 튀어 <b>${ Math.round( 11 * m ) }</b> 피해`, water: m => `강하게 밀쳐내고, 벽에 부딪히면 <b>${ Math.round( 24 * m ) }</b> 피해`,
	fire: m => `3초간 화상으로 초당 <b>${ Math.round( 9 * m ) }</b> 피해 (중첩)`, ice: m => `적을 <b>${ Math.round( 28 + 8 * m ) }%</b> 느리게, 5번 쌓이면 빙결`, mountain: m => `치명타 확률 <b>+${ Math.round( 16 * m ) }%</b> (3배 피해)`,
};
const SN = { thunder: [ '벼락 칼날', '천둥 일격', '번개 걸음', '뇌전 부적' ], water: [ '파도 칼날', '해일 일격', '물결 걸음', '용궁 부적' ], fire: [ '불꽃 칼날', '화염 일격', '불길 걸음', '화염 부적' ], ice: [ '서리 칼날', '혹한 일격', '눈보라 걸음', '빙결 부적' ], mountain: [ '범의 발톱', '범의 일격', '산바람 걸음', '산령 부적' ] };
export const PASSIVES = [
	{ id: 'hp', god: 'mountain', n: '백두의 정기', d: m => `최대 체력 <b>+${ Math.round( 25 * m ) }</b>` },
	{ id: 'speed', god: 'thunder', n: '번개 같은 발', d: m => `이동 속도 <b>+${ Math.round( 9 * m ) }%</b>` },
	{ id: 'dashes', god: 'water', n: '겹물결', d: () => '질주 횟수 <b>+1</b>', max: 2, flat: 1 },
	{ id: 'armor', god: 'ice', n: '얼음 갑주', d: m => `받는 피해 <b>-${ Math.round( 9 * m ) }%</b>`, max: 3 },
	{ id: 'dmg', god: 'fire', n: '타오르는 투지', d: m => `모든 피해 <b>+${ Math.round( 11 * m ) }%</b>` },
	{ id: 'ammo', god: 'fire', n: '부적 다발', d: () => '부적 <b>+1</b>장', flat: 1 },
	{ id: 'critd', god: 'mountain', n: '맹수의 이빨', d: m => `치명타 확률 <b>+${ Math.round( 7 * m ) }%</b>` },
	{ id: 'gauge', god: 'thunder', n: '신명', d: m => `신내림 충전 <b>+${ Math.round( 30 * m ) }%</b>`, max: 2 },
	{ id: 'leech', god: 'water', n: '생명수 한 방울', d: m => `적 처치 시 체력 <b>+${ Math.round( 1.6 * m ) }</b>`, max: 2 },
	{ id: 'slowd', god: 'ice', n: '한파', d: m => `느려진 적에게 피해 <b>+${ Math.round( 18 * m ) }%</b>` },
];
export function rollBoons( god, run, luck = 0 ) {

	const out = [], rar = () => { const r = Math.random() - luck; return r < 0.09 ? 2 : r < 0.38 ? 1 : 0; };
	const pool = Object.keys( SLOTS ).map( ( s, i ) => ( { slot: s, i } ) ).concat( PASSIVES.filter( p => p.god === god && ( run.pass[ p.id + '#' ] || 0 ) < ( p.max || 9 ) ).map( p => ( { pas: p } ) ) );
	while ( out.length < 3 && pool.length ) {

		const e = pool.splice( Math.random() * pool.length | 0, 1 )[ 0 ], cur = e.slot && run.slot[ e.slot ];
		let r = rar(); const same = cur && cur.god === god; if ( same ) r = Math.min( 2, cur.r + 1 ); if ( same && cur.r === 2 && pool.length >= 3 - out.length ) continue;
		const m = RAR[ r ].m * ( same ? cur.lv + 0.35 : 1 );
		if ( e.slot ) out.push( { god, slot: e.slot, r, m, lv: same ? cur.lv + 0.35 : 1, name: SN[ god ][ e.i ], tag: SLOTS[ e.slot ] + ( same ? ' · 강화' : cur ? ` · ${ GODS[ cur.god ].name } 교체` : '' ), desc: { attack: '공격 피해 +25%. ', special: '특수 피해 +30%. ', dash: '질주 끝에 폭발. ', cast: '부적 피해 +40%. ' }[ e.slot ] + fx[ god ]( m ) } );
		else { const p = e.pas; out.push( { god, pas: p.id, r: p.flat ? 1 : r, m: p.flat ? 1 : m, name: p.n, tag: '축복', desc: p.d( m ) } ); }

	}
	return out;

}
/** pairs are [ first room, from room 12 on ]: damage taken, enemy speed (longer warnings), enemy health; then seconds safe after a hit, healing per cleared room, free revives, simultaneous attackers and enemies per wave removed */
export const DIFF = {
	easy: { n: '쉬움', dmg: [ 0.35, 0.6 ], sp: [ 0.66, 0.82 ], hp: [ 0.6, 0.72 ], inv: 1.3, heal: 18, lives: 2, tok: 1, cut: 1 },
	normal: { n: '보통', dmg: [ 0.5, 0.9 ], sp: [ 0.75, 0.96 ], hp: [ 0.72, 0.92 ], inv: 0.95, heal: 8, lives: 1, tok: 0, cut: 0 },
	hard: { n: '어려움', dmg: [ 1, 1 ], sp: [ 1, 1 ], hp: [ 1, 1 ], inv: 0.55, heal: 0, lives: 0, tok: 0, cut: 0 },
};
export const WEAPONS = {
	twin: { name: '쌍신칼', desc: '빠른 3연격 · 특수: 회오리 베기', atk: [ [ 15, 0.25, 2.7, 'slashA', 1 ], [ 15, 0.25, 2.7, 'slashB', - 1 ], [ 30, 0.36, 3.1, 'spin', 1 ] ], sp: { dmg: 34, T: 0.46 }, color: 0x58e6ff },
	glaive: { name: '청룡언월도', desc: '느리고 넓은 참격 · 특수: 땅 가르기', atk: [ [ 32, 0.4, 3.7, 'slashA', 1 ], [ 34, 0.4, 3.7, 'slashB', - 1 ], [ 55, 0.55, 4.0, 'slam', 1 ] ], sp: { dmg: 52, T: 0.55 }, color: 0xffa040 },
	bow: { name: '신궁', desc: '원거리 연사 · 특수: 부채꼴 화살비', atk: [ [ 18, 0.26, 0, 'shoot', 1 ], [ 18, 0.26, 0, 'shoot', 1 ], [ 42, 0.42, 0, 'shoot', 1 ] ], sp: { dmg: 17, T: 0.5 }, color: 0x6cffb0 },
};
export const HAMMERS = [ { id: 'reach', n: '긴 칼날', d: '공격 범위 <b>+25%</b>' }, { id: 'haste', n: '신속의 자루', d: '공격 속도 <b>+18%</b>' }, { id: 'heavy', n: '무쇠 담금질', d: '공격 피해 <b>+30%</b>' }, { id: 'spx', n: '도깨비 문양', d: '특수 피해 <b>+55%</b>' }, { id: 'third', n: '삼재의 일격', d: '3번째 공격 피해 <b>+80%</b>' }, { id: 'vamp', n: '흡혼의 날', d: '적중할 때 <b>4%</b> 확률로 체력 2 회복' } ];
export const META = [
	{ id: 'hp', n: '질긴 숨', d: l => `최대 체력 +${ l * 10 }`, max: 5, c: [ 20, 35, 55, 80, 120 ] }, { id: 'dmg', n: '무당의 신명', d: l => `모든 피해 +${ l * 6 }%`, max: 5, c: [ 25, 45, 70, 100, 140 ] },
	{ id: 'dash', n: '바람 걸음', d: l => `질주 횟수 +${ l }`, max: 1, c: [ 60 ] }, { id: 'life', n: '혼불', d: l => `쓰러져도 ${ l }번 되살아남 (체력 50%)`, max: 2, c: [ 50, 130 ] },
	{ id: 'luck', n: '신들의 총애', d: l => `희귀 축복 확률 +${ l * 8 }%`, max: 3, c: [ 40, 70, 110 ] }, { id: 'heal', n: '나루의 샘', d: l => `방을 정리하면 체력 +${ l * 2 }`, max: 3, c: [ 30, 55, 90 ] },
];
export const WHO = { bari: [ '바리', 'twin' ], gangrim: [ '강림차사', 'gangrim' ], ox: [ '우두나찰', 'ox' ], imugi: [ '이무기', 'imugi' ], yeomra: [ '염라대왕', 'yeomra' ] };
export const TALK = {
	hub: [
		[ [ 'gangrim', '또 강을 거슬러 갈 셈이오? 여긴 망각의 나루. 죽은 자도 뒤를 돌아보지 않는 곳이오.' ], [ 'bari', '나는 죽지 않았어. 아버지께 생명수를 전하기 전까진.' ], [ 'gangrim', '…산 자의 고집이란. 무기를 고르고 북쪽 문으로 가시오. 난 아무것도 못 본 거요.' ] ],
		[ [ 'gangrim', '돌아왔구려. 삼도천은 당신을 삼키지 못하고 매번 뱉어 내는군.' ], [ 'bari', '생명수 덕분인가?' ], [ 'gangrim', '아니면 저 위의 신들이 당신에게 내기를 걸었거나. 모은 넋은 명경에 비추어 보시오.' ] ],
		[ [ 'bari', '강림, 당신은 왜 나를 막지 않지?' ], [ 'gangrim', '명부에 당신 이름이 없소. 없는 사람을 어찌 잡겠소.' ], [ 'gangrim', '…그리고 나도, 문이 열리는 걸 한 번쯤 보고 싶소.' ] ],
		[ [ 'gangrim', '버린 부모를 위해 저승까지 왔다 들었소. 원망스럽지 않소?' ], [ 'bari', '원망스러워. 그래서 직접 만나 물어볼 거야. 살려 놓고.' ] ],
	],
	ox: [ [ [ 'ox', '크흐흐… 산 자의 냄새. 삼도천을 거꾸로 건너는 애송이라니!' ], [ 'bari', '비켜. 나는 돌아가야 해.' ], [ 'ox', '들어온 문은 있어도 나가는 문은 없다. 뼈째 갈아 주마!' ] ], [ [ 'ox', '또 네놈이냐! 이번엔 뿔에 꿰어 걸어 두겠다!' ], [ 'bari', '저번보다 네 도끼가 느려 보이는데.' ] ] ],
	imugi: [ [ [ 'imugi', '천 년을 기다렸다… 생명수 한 모금이면 나는 용이 된다.' ], [ 'bari', '이건 네 것이 아니야.' ], [ 'imugi', '그렇다면 너를 통째로 삼키면 되겠구나.' ] ], [ [ 'imugi', '그 향기… 다시 왔구나, 나의 여의주야.' ] ] ],
	yeomra: [ [ [ 'yeomra', '바리. 버려진 일곱째 왕자. 네 이름은 내 명부에 없다.' ], [ 'bari', '그럼 보내 줘.' ], [ 'yeomra', '이름이 없으니 보낼 수도 없다. 저승의 법은 하나, 들어온 자는 나가지 못한다.' ], [ 'bari', '그 법, 오늘 내가 끊는다.' ] ], [ [ 'yeomra', '몇 번을 죽어도 눈빛이 꺼지지 않는구나.' ], [ 'bari', '꺼뜨리고 싶으면 제대로 해 봐.' ] ] ],
	win: [ [ [ 'yeomra', '…내 칼이 부러지다니. 그 물은 병든 왕이 아니라, 네 안에서 흐르고 있었구나.' ], [ 'bari', '문을 열어.' ], [ 'yeomra', '가거라. 허나 기억해라. 너는 이제 산 자와 죽은 자의 길을 모두 아는 유일한 자다.' ] ] ],
};
export const BOSS = { ox: [ '우두나찰', '삼도천의 옥졸장' ], imugi: [ '이무기', '용이 되지 못한 자' ], yeomra: [ '염라대왕', '저승의 심판자' ] };
