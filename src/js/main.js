/* ============================================================
   ENTRY: one page, three roles
   (default) TV/host · ?tv=1 TV only · ?ctl=1 teacher tab · ?room=CODE phone
   ============================================================ */
import {URLP} from './net/transport.js';
import {initPhone} from './phone/phone.js';
import {initCtl} from './host/ctl.js';
import {initHost} from './host/index.js';

if (URLP.get('room')) initPhone();
else if (URLP.get('ctl') === '1') initCtl();
else initHost();
