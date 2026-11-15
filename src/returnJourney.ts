import type {Ride} from './data';
export type ReturnProposal={candidateId:string;myAccepted:boolean;peerAccepted:boolean;sample:true};
export function proposeReturn(ride:Ride,candidateId:string):Ride{return {...ride,driverId:undefined,passengerIds:ride.mode==='driver'?[...(ride.passengerIds||[])]:[],status:undefined,proposal:{candidateId,myAccepted:false,peerAccepted:false,sample:true}}}
export function acceptReturn(ride:Ride,actor:'self'|'sample-peer',verified:boolean,eligible:boolean):Ride{
 const pending=ride.proposal;
 if(!pending||!verified||!eligible)throw Error('재직 확인과 현재 귀가 조건을 먼저 확인해 주세요.');
 const proposal={...pending,...(actor==='self'?{myAccepted:true}:{peerAccepted:true})};
 const ready=proposal.myAccepted&&proposal.peerAccepted;
 const previous=ride.mode==='driver'?[...(ride.passengerIds||[])]:[];
 if(ready&&ride.mode==='driver'&&!previous.includes(proposal.candidateId)&&previous.length>=ride.seats)throw Error('나눌 빈자리가 모두 찼어요.');
 return {...ride,proposal,driverId:ready&&ride.mode==='passenger'?proposal.candidateId:undefined,passengerIds:ride.mode==='driver'?(ready?[...new Set([...previous,proposal.candidateId])]:previous):[],status:undefined};
}
export function isProposalConfirmed(ride:Ride):boolean{
 const proposal=ride.proposal;
 return !!proposal?.myAccepted&&!!proposal.peerAccepted&&(ride.mode==='passenger'?ride.driverId===proposal.candidateId:!!ride.passengerIds?.includes(proposal.candidateId));
}
