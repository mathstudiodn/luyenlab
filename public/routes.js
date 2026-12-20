// Public route labels. VietMath uses the vn question schema in storage.
const trackLabels=Object.freeze({vn:'THPT',vietmath:'VietMath',sat:'SAT',hsg:'HSG'});
const trackIds=Object.freeze(Object.keys(trackLabels));
const gradeTracks=Object.freeze(trackIds.filter(id=>id!=='sat'));
const bankTracks=Object.freeze(trackIds.filter(id=>id!=='vietmath'));
