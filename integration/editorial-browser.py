"""Corrected native readers: both directions, desktop and mobile."""
from playwright.sync_api import sync_playwright,expect
import os
import re
import json
from pathlib import Path
from urllib.parse import urlencode,quote
BASE=os.getenv('DIRECTBIBLE_URL','http://127.0.0.1:8785')
SWETE_LOOKUP_CASES=[('Numbers 3:4', 'lxx/swete/Num/3/4', 'lxx/swete/Num/3/4/src/6/1', 'Τυρίου', 'lxx/swete/Num/3/4/direct/8', 'Tyrian', ['lxx/swete/Num/3/4/src/6/1'], None), ('Numbers 32:14', 'lxx/swete/Num/32/14', 'lxx/swete/Num/32/14/src/17/1', 'Τυρίου', 'lxx/swete/Num/32/14/direct/28', 'Tyre', ['lxx/swete/Num/32/14/src/17/1'], None), ('Numbers 32:32', 'lxx/swete/Num/32/32', 'lxx/swete/Num/32/32/src/5/1', 'Τυρίου', 'lxx/swete/Num/32/32/direct/7', 'Tyre', ['lxx/swete/Num/32/32/src/5/1'], None), ('Deuteronomy 1:43', 'lxx/swete/Deut/1/43', 'lxx/swete/Deut/1/43/src/12/1', 'Τυρίου', 'lxx/swete/Deut/1/43/direct/21', 'Tyre', ['lxx/swete/Deut/1/43/src/12/1'], None), ('1 Samuel 5:6', 'lxx/swete/1Sam/5/6', 'lxx/swete/1Sam/5/6/src/4/1', 'Τυρίου', 'lxx/swete/1Sam/5/6/direct/5', 'Tyre', ['lxx/swete/1Sam/5/6/src/4/1'], None), ('1 Samuel 6:2', 'lxx/swete/1Sam/6/2', 'lxx/swete/1Sam/6/2/src/17/1', 'Τυρίου', 'lxx/swete/1Sam/6/2/direct/24', 'Tyre', ['lxx/swete/1Sam/6/2/src/17/1'], None), ('1 Samuel 7:5', 'lxx/swete/1Sam/7/5', 'lxx/swete/1Sam/7/5/src/14/1', 'Τύριον', 'lxx/swete/1Sam/7/5/direct/18', 'Tyre', ['lxx/swete/1Sam/7/5/src/14/1'], None), ('1 Samuel 7:6', 'lxx/swete/1Sam/7/6', 'lxx/swete/1Sam/7/6/src/10/1', 'Τυρίου', 'lxx/swete/1Sam/7/6/direct/15', 'Tyre', ['lxx/swete/1Sam/7/6/src/10/1'], None), ('1 Samuel 12:14', 'lxx/swete/1Sam/12/14', 'lxx/swete/1Sam/12/14/src/17/1', 'Τυρίου', 'lxx/swete/1Sam/12/14/direct/25', 'Tyre', ['lxx/swete/1Sam/12/14/src/17/1'], None), ('1 Samuel 16:14', 'lxx/swete/1Sam/16/14', 'lxx/swete/1Sam/16/14/src/13/1', 'Τυρίου', 'lxx/swete/1Sam/16/14/direct/16', 'Tyriou', ['lxx/swete/1Sam/16/14/src/13/1'], None), ('1 Samuel 16:15', 'lxx/swete/1Sam/16/15', 'lxx/swete/1Sam/16/15/src/11/1', 'Τυρίου', 'lxx/swete/1Sam/16/15/direct/17', 'Tyriou', ['lxx/swete/1Sam/16/15/src/11/1'], None), ('2 Samuel 6:9', 'lxx/swete/2Sam/6/9', 'lxx/swete/2Sam/6/9/src/17/1', 'Τυρίου', 'lxx/swete/2Sam/6/9/direct/17', 'Tyre', ['lxx/swete/2Sam/6/9/src/17/1'], None), ('1 Samuel 7:6', 'lxx/swete/1Sam/7/6', 'lxx/swete/1Sam/7/6/src/24/1', 'κυρίου', 'lxx/swete/1Sam/7/6/direct/34', 'Lord', ['lxx/swete/1Sam/7/6/src/24/1'], 'κύριος')]
OT_GROUP_CASES=[('Exodus 28:25', 'mt/wlc/Exod/28/25', '0256X/1', '27', 'at'), ('Exodus 28:25', 'mt/wlc/Exod/28/25', '025Dq/2', '28', 'its'), ('Exodus 28:25', 'mt/wlc/Exod/28/25', '02unZ/1', '29', 'front'), ('Exodus 28:25', 'mt/wlc/Exod/28/25', '025Dq/1', '29', 'front'), ('Exodus 29:33', 'mt/wlc/Exod/29/33', '02pXS/1', '12', 'to'), ('Exodus 29:33', 'mt/wlc/Exod/29/33', '02pXS/2', '13', 'ordain'), ('Exodus 29:33', 'mt/wlc/Exod/29/33', '02j5m/1', '13', 'ordain'), ('Exodus 29:33', 'mt/wlc/Exod/29/33', '02j5m/2', '14', 'them'), ('Deuteronomy 7:19', 'mt/wlc/Deut/7/19', '05eCW/1', '42', 'of'), ('Deuteronomy 7:19', 'mt/wlc/Deut/7/19', '05eCW/2', '42', 'of'), ('Deuteronomy 7:19', 'mt/wlc/Deut/7/19', '05NTZ/1', '43', 'whom'), ('Deuteronomy 7:19', 'mt/wlc/Deut/7/19', '05eCW/3', '43', 'whom'), ('Deuteronomy 14:9', 'lxx/swete/Deut/14/9', '10/1', '14', 'that'), ('Deuteronomy 14:9', 'lxx/swete/Deut/14/9', '11/1', '15', 'have'), ('Deuteronomy 14:9', 'lxx/swete/Deut/14/9', '12/1', '15', 'have'), ('Deuteronomy 14:9', 'lxx/swete/Deut/14/9', '13/1', '15', 'have'), ('Deuteronomy 14:10', 'lxx/swete/Deut/14/10', '3/1', '3', 'that'), ('Deuteronomy 14:10', 'lxx/swete/Deut/14/10', '5/1', '4', 'have'), ('Deuteronomy 14:10', 'lxx/swete/Deut/14/10', '6/1', '4', 'have'), ('Deuteronomy 14:10', 'lxx/swete/Deut/14/10', '4/1', '5', 'no'), ('2 Kings 8:18', 'mt/wlc/2Kgs/8/18', '12kSN/1', '27', 'his'), ('2 Kings 8:18', 'mt/wlc/2Kgs/8/18', '12kSN/2', '27', 'his'), ('2 Kings 8:18', 'mt/wlc/2Kgs/8/18', '12M79/1', '28', 'wife'), ('2 Kings 8:18', 'mt/wlc/2Kgs/8/18', '12M79/2', '28', 'wife'), ('2 Kings 14:14', 'lxx/swete/2Kgs/14/14', '24/1', '33', 'the'), ('2 Kings 14:14', 'lxx/swete/2Kgs/14/14', '25/1', '34', 'hostages'), ('2 Kings 14:14', 'lxx/swete/2Kgs/14/14', '26/1', '34', 'hostages'), ('2 Kings 14:14', 'lxx/swete/2Kgs/14/14', '27/1', '34', 'hostages'), ('2 Kings 19:25', 'mt/wlc/2Kgs/19/25', '121xJ/1', '12', 'from'), ('2 Kings 19:25', 'mt/wlc/2Kgs/19/25', '121xJ/2', '12', 'from'), ('2 Kings 19:25', 'mt/wlc/2Kgs/19/25', '12XbU/1', '13', 'ancient'), ('2 Kings 19:25', 'mt/wlc/2Kgs/19/25', '121xJ/3', '14', 'days'), ('Nehemiah 5:8', 'mt/wlc/Neh/5/8', '16mry/2', '27', 'we'), ('Nehemiah 5:8', 'mt/wlc/Neh/5/8', '16bcM/1', '24', 'as'), ('Nehemiah 5:8', 'mt/wlc/Neh/5/8', '16bcM/2', '24', 'as'), ('Nehemiah 5:8', 'mt/wlc/Neh/5/8', '16mry/1', '24', 'as'), ('Nehemiah 5:8', 'mt/wlc/Neh/5/8', '16bcM/1', '25', 'far'), ('Nehemiah 5:8', 'mt/wlc/Neh/5/8', '16bcM/2', '25', 'far'), ('Nehemiah 5:8', 'mt/wlc/Neh/5/8', '16mry/1', '25', 'far'), ('Nehemiah 5:8', 'mt/wlc/Neh/5/8', '16bcM/1', '26', 'as'), ('Nehemiah 5:8', 'mt/wlc/Neh/5/8', '16bcM/2', '26', 'as'), ('Nehemiah 5:8', 'mt/wlc/Neh/5/8', '16mry/1', '26', 'as'), ('Nehemiah 5:8', 'mt/wlc/Neh/5/8', '16bcM/1', '28', 'could'), ('Nehemiah 5:8', 'mt/wlc/Neh/5/8', '16bcM/2', '28', 'could'), ('Nehemiah 5:8', 'mt/wlc/Neh/5/8', '16mry/1', '28', 'could'), ('Job 18:19', 'lxx/swete/Job/18/19', '9/1', '16', 'under'), ('Job 18:19', 'lxx/swete/Job/18/19', '10/1', '16', 'under'), ('Job 18:19', 'lxx/swete/Job/18/19', '11/1', '16', 'under'), ('Job 18:19', 'lxx/swete/Job/18/19', '12/1', '17', 'heaven'), ('Ecclesiastes 3:21', 'mt/wlc/Eccl/3/21', '21965/2', '12', 'goes'), ('Ecclesiastes 3:21', 'mt/wlc/Eccl/3/21', '21Pw8/1', '13', 'upward'), ('Ecclesiastes 3:21', 'mt/wlc/Eccl/3/21', '21Pw8/2', '13', 'upward'), ('Ecclesiastes 3:21', 'mt/wlc/Eccl/3/21', '21Pw8/3', '13', 'upward'), ('Jonah 1:7', 'mt/wlc/Jonah/1/7', '32BU7/4', '24', 'whose'), ('Jonah 1:7', 'mt/wlc/Jonah/1/7', '32BU7/1', '23', 'on'), ('Jonah 1:7', 'mt/wlc/Jonah/1/7', '32BU7/2', '23', 'on'), ('Jonah 1:7', 'mt/wlc/Jonah/1/7', '32BU7/3', '23', 'on'), ('Jonah 1:7', 'mt/wlc/Jonah/1/7', '32BU7/1', '25', 'account'), ('Jonah 1:7', 'mt/wlc/Jonah/1/7', '32BU7/2', '25', 'account'), ('Jonah 1:7', 'mt/wlc/Jonah/1/7', '32BU7/3', '25', 'account'), ('Jonah 1:8', 'mt/wlc/Jonah/1/8', '32fPi/2', '14', 'whose'), ('Jonah 1:8', 'mt/wlc/Jonah/1/8', '32zTj/1', '13', 'on'), ('Jonah 1:8', 'mt/wlc/Jonah/1/8', '32zTj/2', '13', 'on'), ('Jonah 1:8', 'mt/wlc/Jonah/1/8', '32fPi/1', '13', 'on'), ('Jonah 1:8', 'mt/wlc/Jonah/1/8', '32zTj/1', '15', 'account'), ('Jonah 1:8', 'mt/wlc/Jonah/1/8', '32zTj/2', '15', 'account'), ('Jonah 1:8', 'mt/wlc/Jonah/1/8', '32fPi/1', '15', 'account'), ('Jonah 1:12', 'mt/wlc/Jonah/1/12', '32PVx/4', '39', 'me'), ('Jonah 1:12', 'mt/wlc/Jonah/1/12', '32PVx/1', '37', 'because'), ('Jonah 1:12', 'mt/wlc/Jonah/1/12', '32PVx/2', '37', 'because'), ('Jonah 1:12', 'mt/wlc/Jonah/1/12', '32PVx/3', '37', 'because'), ('Jonah 1:12', 'mt/wlc/Jonah/1/12', '32PVx/1', '38', 'of'), ('Jonah 1:12', 'mt/wlc/Jonah/1/12', '32PVx/2', '38', 'of'), ('Jonah 1:12', 'mt/wlc/Jonah/1/12', '32PVx/3', '38', 'of'), ('Jonah 4:10', 'lxx/swete/Jonah/4/10', '9/1', '14', 'for'), ('Jonah 4:10', 'lxx/swete/Jonah/4/10', '13/1', '14', 'for'), ('Jonah 4:10', 'lxx/swete/Jonah/4/10', '10/1', '15', 'which'), ('Jonah 4:10', 'lxx/swete/Jonah/4/10', '14/1', '15', 'which'), ('Habakkuk 2:6', 'lxx/swete/Hab/2/6', '19/1', '33', 'what'), ('Habakkuk 2:6', 'lxx/swete/Hab/2/6', '21/1', '34', 'is'), ('Habakkuk 2:6', 'lxx/swete/Hab/2/6', '20/1', '35', 'not'), ('Habakkuk 2:6', 'lxx/swete/Hab/2/6', '22/1', '36', 'his')]
OT_GROUP_REVERSE={('mt/wlc/Exod/28/25', '27'): ('0256X/1',), ('mt/wlc/Exod/28/25', '28'): ('025Dq/2',), ('mt/wlc/Exod/28/25', '29'): ('02unZ/1', '025Dq/1'), ('mt/wlc/Exod/29/33', '12'): ('02pXS/1',), ('mt/wlc/Exod/29/33', '13'): ('02pXS/2', '02j5m/1'), ('mt/wlc/Exod/29/33', '14'): ('02j5m/2',), ('mt/wlc/Deut/7/19', '42'): ('05eCW/1', '05eCW/2'), ('mt/wlc/Deut/7/19', '43'): ('05NTZ/1', '05eCW/3'), ('lxx/swete/Deut/14/9', '14'): ('10/1',), ('lxx/swete/Deut/14/9', '15'): ('11/1', '12/1', '13/1'), ('lxx/swete/Deut/14/10', '3'): ('3/1',), ('lxx/swete/Deut/14/10', '4'): ('5/1', '6/1'), ('lxx/swete/Deut/14/10', '5'): ('4/1',), ('mt/wlc/2Kgs/8/18', '27'): ('12kSN/1', '12kSN/2'), ('mt/wlc/2Kgs/8/18', '28'): ('12M79/1', '12M79/2'), ('lxx/swete/2Kgs/14/14', '33'): ('24/1',), ('lxx/swete/2Kgs/14/14', '34'): ('25/1', '26/1', '27/1'), ('mt/wlc/2Kgs/19/25', '12'): ('121xJ/1', '121xJ/2'), ('mt/wlc/2Kgs/19/25', '13'): ('12XbU/1',), ('mt/wlc/2Kgs/19/25', '14'): ('121xJ/3',), ('mt/wlc/Neh/5/8', '27'): ('16mry/2',), ('mt/wlc/Neh/5/8', '24'): ('16bcM/1', '16bcM/2', '16mry/1'), ('mt/wlc/Neh/5/8', '25'): ('16bcM/1', '16bcM/2', '16mry/1'), ('mt/wlc/Neh/5/8', '26'): ('16bcM/1', '16bcM/2', '16mry/1'), ('mt/wlc/Neh/5/8', '28'): ('16bcM/1', '16bcM/2', '16mry/1'), ('lxx/swete/Job/18/19', '16'): ('9/1', '10/1', '11/1'), ('lxx/swete/Job/18/19', '17'): ('12/1',), ('mt/wlc/Eccl/3/21', '12'): ('21965/2',), ('mt/wlc/Eccl/3/21', '13'): ('21Pw8/1', '21Pw8/2', '21Pw8/3'), ('mt/wlc/Jonah/1/7', '24'): ('32BU7/4',), ('mt/wlc/Jonah/1/7', '23'): ('32BU7/1', '32BU7/2', '32BU7/3'), ('mt/wlc/Jonah/1/7', '25'): ('32BU7/1', '32BU7/2', '32BU7/3'), ('mt/wlc/Jonah/1/8', '14'): ('32fPi/2',), ('mt/wlc/Jonah/1/8', '13'): ('32zTj/1', '32zTj/2', '32fPi/1'), ('mt/wlc/Jonah/1/8', '15'): ('32zTj/1', '32zTj/2', '32fPi/1'), ('mt/wlc/Jonah/1/12', '39'): ('32PVx/4',), ('mt/wlc/Jonah/1/12', '37'): ('32PVx/1', '32PVx/2', '32PVx/3'), ('mt/wlc/Jonah/1/12', '38'): ('32PVx/1', '32PVx/2', '32PVx/3'), ('lxx/swete/Jonah/4/10', '14'): ('9/1', '13/1'), ('lxx/swete/Jonah/4/10', '15'): ('10/1', '14/1'), ('lxx/swete/Hab/2/6', '33'): ('19/1',), ('lxx/swete/Hab/2/6', '34'): ('21/1',), ('lxx/swete/Hab/2/6', '35'): ('20/1',), ('lxx/swete/Hab/2/6', '36'): ('22/1',)}
OT_GROUP_BATCH17=[('Leviticus 9:22', 'lxx/swete/Lev/9/22', '12/1', '18', 'the'), ('Leviticus 9:22', 'lxx/swete/Lev/9/22', '13/1', '19', 'sin'), ('Leviticus 9:22', 'lxx/swete/Lev/9/22', '14/1', '19', 'sin'), ('Leviticus 9:22', 'lxx/swete/Lev/9/22', '15/1', '19', 'sin'), ('Leviticus 9:22', 'lxx/swete/Lev/9/22', '13/1', '20', 'offering'), ('Leviticus 9:22', 'lxx/swete/Lev/9/22', '14/1', '20', 'offering'), ('Leviticus 9:22', 'lxx/swete/Lev/9/22', '15/1', '20', 'offering'), ('Leviticus 10:17', 'lxx/swete/Lev/10/17', '5/1', '6', 'the'), ('Leviticus 10:17', 'lxx/swete/Lev/10/17', '6/1', '7', 'sin'), ('Leviticus 10:17', 'lxx/swete/Lev/10/17', '7/1', '7', 'sin'), ('Leviticus 10:17', 'lxx/swete/Lev/10/17', '8/1', '7', 'sin'), ('Leviticus 10:17', 'lxx/swete/Lev/10/17', '6/1', '8', 'offering'), ('Leviticus 10:17', 'lxx/swete/Lev/10/17', '7/1', '8', 'offering'), ('Leviticus 10:17', 'lxx/swete/Lev/10/17', '8/1', '8', 'offering'), ('Leviticus 10:19', 'lxx/swete/Lev/10/19', '27/1', '39', 'the'), ('Leviticus 10:19', 'lxx/swete/Lev/10/19', '28/1', '40', 'sin'), ('Leviticus 10:19', 'lxx/swete/Lev/10/19', '29/1', '40', 'sin'), ('Leviticus 10:19', 'lxx/swete/Lev/10/19', '30/1', '40', 'sin'), ('Leviticus 10:19', 'lxx/swete/Lev/10/19', '28/1', '41', 'offerings'), ('Leviticus 10:19', 'lxx/swete/Lev/10/19', '29/1', '41', 'offerings'), ('Leviticus 10:19', 'lxx/swete/Lev/10/19', '30/1', '41', 'offerings'), ('Deuteronomy 1:31', 'lxx/swete/Deut/1/31', '19/1', '28', 'as'), ('Deuteronomy 1:31', 'lxx/swete/Deut/1/31', '20/1', '28', 'as'), ('Deuteronomy 1:31', 'lxx/swete/Deut/1/31', '21/1', '29', 'a'), ('Deuteronomy 1:31', 'lxx/swete/Deut/1/31', '23/1', '30', 'man'), ('Deuteronomy 4:21', 'mt/wlc/Deut/4/21', '05ose/1', '16', 'that'), ('Deuteronomy 4:21', 'mt/wlc/Deut/4/21', '05min/2', '17', 'I'), ('Deuteronomy 4:21', 'mt/wlc/Deut/4/21', '05min/1', '18', 'would'), ('Deuteronomy 4:21', 'mt/wlc/Deut/4/21', '05min/1', '20', 'cross'), ('Deuteronomy 4:21', 'mt/wlc/Deut/4/21', '05ose/2', '19', 'not'), ('Joshua 3:16', 'lxx/swete/Josh/3/16', '28/1', '45', 'until'), ('Joshua 3:16', 'lxx/swete/Josh/3/16', '29/1', '46', 'finally'), ('Joshua 3:16', 'lxx/swete/Josh/3/16', '30/1', '46', 'finally'), ('Joshua 3:16', 'lxx/swete/Josh/3/16', '31/1', '46', 'finally'), ('Joshua 15:5', 'mt/wlc/Josh/15/5', '06cfw/1', '21', 'on'), ('Joshua 15:5', 'mt/wlc/Josh/15/5', '06cfw/2', '22', 'the'), ('Joshua 15:5', 'mt/wlc/Josh/15/5', '06cfw/2', '24', 'side'), ('Joshua 15:5', 'mt/wlc/Josh/15/5', '066j8/1', '23', 'north'), ('Joshua 15:5', 'mt/wlc/Josh/15/5', '066j8/2', '23', 'north'), ('Joshua 18:12', 'mt/wlc/Josh/18/12', '06ofC/1', '4', 'on'), ('Joshua 18:12', 'mt/wlc/Josh/18/12', '06ofC/2', '5', 'the'), ('Joshua 18:12', 'mt/wlc/Josh/18/12', '06ofC/2', '7', 'side'), ('Joshua 18:12', 'mt/wlc/Josh/18/12', '06qYG/1', '6', 'north'), ('Joshua 18:12', 'mt/wlc/Josh/18/12', '06qYG/2', '6', 'north'), ('Joshua 18:20', 'mt/wlc/Josh/18/20', '06nrC/1', '7', 'on'), ('Joshua 18:20', 'mt/wlc/Josh/18/20', '06nrC/2', '8', 'the'), ('Joshua 18:20', 'mt/wlc/Josh/18/20', '06nrC/2', '10', 'side'), ('Joshua 18:20', 'mt/wlc/Josh/18/20', '06USe/1', '9', 'east'), ('Joshua 18:20', 'mt/wlc/Josh/18/20', '06USe/2', '9', 'east'), ('2 Samuel 10:9', 'lxx/swete/2Sam/10/9', '11/1', '15', 'from'), ('2 Samuel 10:9', 'lxx/swete/2Sam/10/9', '12/1', '16', 'the'), ('2 Samuel 10:9', 'lxx/swete/2Sam/10/9', '13/1', '16', 'the'), ('2 Samuel 10:9', 'lxx/swete/2Sam/10/9', '14/1', '16', 'the'), ('2 Samuel 10:9', 'lxx/swete/2Sam/10/9', '12/1', '17', 'front'), ('2 Samuel 10:9', 'lxx/swete/2Sam/10/9', '13/1', '17', 'front'), ('2 Samuel 10:9', 'lxx/swete/2Sam/10/9', '14/1', '17', 'front'), ('2 Kings 15:16', 'lxx/swete/2Kgs/15/16', '25/1', '31', 'the'), ('2 Kings 15:16', 'lxx/swete/2Kgs/15/16', '26/1', '32', 'pregnant'), ('2 Kings 15:16', 'lxx/swete/2Kgs/15/16', '27/1', '32', 'pregnant'), ('2 Kings 15:16', 'lxx/swete/2Kgs/15/16', '28/1', '32', 'pregnant'), ('2 Kings 15:16', 'lxx/swete/2Kgs/15/16', '26/1', '33', 'women'), ('2 Kings 15:16', 'lxx/swete/2Kgs/15/16', '27/1', '33', 'women'), ('2 Kings 15:16', 'lxx/swete/2Kgs/15/16', '28/1', '33', 'women'), ('2 Chronicles 31:14', 'lxx/swete/2Chr/31/14', '20/1', '29', 'the'), ('2 Chronicles 31:14', 'lxx/swete/2Chr/31/14', '22/1', '30', 'most'), ('2 Chronicles 31:14', 'lxx/swete/2Chr/31/14', '23/1', '30', 'most'), ('2 Chronicles 31:14', 'lxx/swete/2Chr/31/14', '21/1', '31', 'holy'), ('2 Chronicles 31:14', 'lxx/swete/2Chr/31/14', '21/1', '32', 'things'), ('Isaiah 48:17', 'lxx/swete/Isa/48/17', '20/1', '34', 'in'), ('Isaiah 48:17', 'lxx/swete/Isa/48/17', '23/1', '34', 'in'), ('Isaiah 48:17', 'lxx/swete/Isa/48/17', '21/1', '35', 'which'), ('Isaiah 48:17', 'lxx/swete/Isa/48/17', '24/1', '35', 'which'), ('Lamentations 4:14', 'lxx/swete/Lam/4/14', '10/1', '15', 'when'), ('Lamentations 4:14', 'lxx/swete/Lam/4/14', '11/1', '15', 'when'), ('Lamentations 4:14', 'lxx/swete/Lam/4/14', '12/1', '16', 'unable'), ('Lamentations 4:14', 'lxx/swete/Lam/4/14', '13/1', '16', 'unable'), ('Ezekiel 42:14', 'lxx/swete/Ezek/42/14', '30/1', '39', 'in'), ('Ezekiel 42:14', 'lxx/swete/Ezek/42/14', '33/1', '39', 'in'), ('Ezekiel 42:14', 'lxx/swete/Ezek/42/14', '31/1', '40', 'which'), ('Ezekiel 42:14', 'lxx/swete/Ezek/42/14', '34/1', '40', 'which'), ('Amos 9:12', 'lxx/swete/Amos/9/12', '11/1', '11', 'upon'), ('Amos 9:12', 'lxx/swete/Amos/9/12', '17/1', '11', 'upon'), ('Amos 9:12', 'lxx/swete/Amos/9/12', '12/1', '12', 'whom'), ('Amos 9:12', 'lxx/swete/Amos/9/12', '18/1', '12', 'whom'), ('Micah 5:8', 'lxx/swete/Mic/5/8', '34/1', '49', 'no'), ('Micah 5:8', 'lxx/swete/Mic/5/8', '35/1', '49', 'no'), ('Micah 5:8', 'lxx/swete/Mic/5/8', '36/1', '50', 'one'), ('Micah 5:8', 'lxx/swete/Mic/5/8', '37/1', '51', 'rescues')]
OT_GROUP_CASES+=OT_GROUP_BATCH17
OT_GROUP_REVERSE.update({('lxx/swete/Lev/9/22', '18'): ('12/1',), ('lxx/swete/Lev/9/22', '19'): ('13/1', '14/1', '15/1'), ('lxx/swete/Lev/9/22', '20'): ('13/1', '14/1', '15/1'), ('lxx/swete/Lev/10/17', '6'): ('5/1',), ('lxx/swete/Lev/10/17', '7'): ('6/1', '7/1', '8/1'), ('lxx/swete/Lev/10/17', '8'): ('6/1', '7/1', '8/1'), ('lxx/swete/Lev/10/19', '39'): ('27/1',), ('lxx/swete/Lev/10/19', '40'): ('28/1', '29/1', '30/1'), ('lxx/swete/Lev/10/19', '41'): ('28/1', '29/1', '30/1'), ('lxx/swete/Deut/1/31', '28'): ('19/1', '20/1'), ('lxx/swete/Deut/1/31', '29'): ('21/1',), ('lxx/swete/Deut/1/31', '30'): ('23/1',), ('mt/wlc/Deut/4/21', '16'): ('05ose/1',), ('mt/wlc/Deut/4/21', '17'): ('05min/2',), ('mt/wlc/Deut/4/21', '18'): ('05min/1',), ('mt/wlc/Deut/4/21', '20'): ('05min/1',), ('mt/wlc/Deut/4/21', '19'): ('05ose/2',), ('lxx/swete/Josh/3/16', '45'): ('28/1',), ('lxx/swete/Josh/3/16', '46'): ('29/1', '30/1', '31/1'), ('mt/wlc/Josh/15/5', '21'): ('06cfw/1',), ('mt/wlc/Josh/15/5', '22'): ('06cfw/2',), ('mt/wlc/Josh/15/5', '24'): ('06cfw/2',), ('mt/wlc/Josh/15/5', '23'): ('066j8/1', '066j8/2'), ('mt/wlc/Josh/18/12', '4'): ('06ofC/1',), ('mt/wlc/Josh/18/12', '5'): ('06ofC/2',), ('mt/wlc/Josh/18/12', '7'): ('06ofC/2',), ('mt/wlc/Josh/18/12', '6'): ('06qYG/1', '06qYG/2'), ('mt/wlc/Josh/18/20', '7'): ('06nrC/1',), ('mt/wlc/Josh/18/20', '8'): ('06nrC/2',), ('mt/wlc/Josh/18/20', '10'): ('06nrC/2',), ('mt/wlc/Josh/18/20', '9'): ('06USe/1', '06USe/2'), ('lxx/swete/2Sam/10/9', '15'): ('11/1',), ('lxx/swete/2Sam/10/9', '16'): ('12/1', '13/1', '14/1'), ('lxx/swete/2Sam/10/9', '17'): ('12/1', '13/1', '14/1'), ('lxx/swete/2Kgs/15/16', '31'): ('25/1',), ('lxx/swete/2Kgs/15/16', '32'): ('26/1', '27/1', '28/1'), ('lxx/swete/2Kgs/15/16', '33'): ('26/1', '27/1', '28/1'), ('lxx/swete/2Chr/31/14', '29'): ('20/1',), ('lxx/swete/2Chr/31/14', '30'): ('22/1', '23/1'), ('lxx/swete/2Chr/31/14', '31'): ('21/1',), ('lxx/swete/2Chr/31/14', '32'): ('21/1',), ('lxx/swete/Isa/48/17', '34'): ('20/1', '23/1'), ('lxx/swete/Isa/48/17', '35'): ('21/1', '24/1'), ('lxx/swete/Lam/4/14', '15'): ('10/1', '11/1'), ('lxx/swete/Lam/4/14', '16'): ('12/1', '13/1'), ('lxx/swete/Ezek/42/14', '39'): ('30/1', '33/1'), ('lxx/swete/Ezek/42/14', '40'): ('31/1', '34/1'), ('lxx/swete/Amos/9/12', '11'): ('11/1', '17/1'), ('lxx/swete/Amos/9/12', '12'): ('12/1', '18/1'), ('lxx/swete/Mic/5/8', '49'): ('34/1', '35/1'), ('lxx/swete/Mic/5/8', '50'): ('36/1',), ('lxx/swete/Mic/5/8', '51'): ('37/1',)})
OT_GROUP_BATCH18=[('1 Chronicles 14:4', 'mt/wlc/1Chr/14/4', '13iog/1', '10', 'to'), ('1 Chronicles 14:4', 'mt/wlc/1Chr/14/4', '13ZR9/1', '10', 'to'), ('1 Chronicles 14:4', 'mt/wlc/1Chr/14/4', '13z2U/1', '10', 'to'), ('1 Chronicles 14:4', 'mt/wlc/1Chr/14/4', '13z2U/2', '11', 'him'), ('Psalms 103:33', 'lxx/swete/Ps/103/33', '4/1', '7', 'as'), ('Psalms 103:33', 'lxx/swete/Ps/103/33', '5/1', '7', 'as'), ('Psalms 103:33', 'lxx/swete/Ps/103/33', '4/1', '8', 'long'), ('Psalms 103:33', 'lxx/swete/Ps/103/33', '5/1', '8', 'long'), ('Psalms 103:33', 'lxx/swete/Ps/103/33', '4/1', '9', 'as'), ('Psalms 103:33', 'lxx/swete/Ps/103/33', '5/1', '9', 'as'), ('Psalms 103:33', 'lxx/swete/Ps/103/33', '7/1', '10', 'I'), ('Psalms 103:33', 'lxx/swete/Ps/103/33', '6/1', '11', 'live'), ('Leviticus 20:15', 'mt/wlc/Lev/20/15', '03Cs2/1', '13', 'surely'), ('Leviticus 20:15', 'mt/wlc/Lev/20/15', '03QCd/1', '12', 'shall'), ('Leviticus 20:15', 'mt/wlc/Lev/20/15', '03QCd/1', '14', 'be'), ('Leviticus 20:15', 'mt/wlc/Lev/20/15', '03QCd/1', '15', 'executed'), ('Leviticus 20:16', 'mt/wlc/Lev/20/16', '03JSL/1', '26', 'surely'), ('Leviticus 20:16', 'mt/wlc/Lev/20/16', '03qWL/1', '24', 'They'), ('Leviticus 20:16', 'mt/wlc/Lev/20/16', '03qWL/1', '25', 'shall'), ('Leviticus 20:16', 'mt/wlc/Lev/20/16', '03qWL/1', '27', 'be'), ('Leviticus 20:16', 'mt/wlc/Lev/20/16', '03qWL/1', '28', 'executed'), ('Leviticus 20:27', 'mt/wlc/Lev/20/27', '03BcP/1', '19', 'surely'), ('Leviticus 20:27', 'mt/wlc/Lev/20/27', '03cFA/1', '17', 'they'), ('Leviticus 20:27', 'mt/wlc/Lev/20/27', '03cFA/1', '18', 'shall'), ('Leviticus 20:27', 'mt/wlc/Lev/20/27', '03cFA/1', '20', 'be'), ('Leviticus 20:27', 'mt/wlc/Lev/20/27', '03cFA/1', '21', 'executed'), ('Judges 13:22', 'mt/wlc/Judg/13/22', '0799n/1', '10', 'surely'), ('Judges 13:22', 'mt/wlc/Judg/13/22', '07SnR/1', '8', 'We'), ('Judges 13:22', 'mt/wlc/Judg/13/22', '07SnR/1', '9', 'will'), ('Judges 13:22', 'mt/wlc/Judg/13/22', '07SnR/1', '11', 'die'), ('Judges 15:13', 'mt/wlc/Judg/15/13', '07Nbz/1', '13', 'surely'), ('Judges 15:13', 'mt/wlc/Judg/15/13', '07Dh7/1', '11', 'we'), ('Judges 15:13', 'mt/wlc/Judg/15/13', '07Dh7/1', '12', 'will'), ('Judges 15:13', 'mt/wlc/Judg/15/13', '07Dh7/1', '14', 'bind'), ('Ezekiel 3:18', 'mt/wlc/Ezek/3/18', '26XQw/1', '12', 'surely'), ('Ezekiel 3:18', 'mt/wlc/Ezek/3/18', '26Ssi/1', '10', 'You'), ('Ezekiel 3:18', 'mt/wlc/Ezek/3/18', '26Ssi/1', '11', 'shall'), ('Ezekiel 3:18', 'mt/wlc/Ezek/3/18', '26Ssi/1', '13', 'die')]
OT_GROUP_CASES+=OT_GROUP_BATCH18
OT_GROUP_REVERSE.update({('mt/wlc/1Chr/14/4', '10'): ('13iog/1', '13ZR9/1', '13z2U/1'), ('mt/wlc/1Chr/14/4', '11'): ('13z2U/2',), ('lxx/swete/Ps/103/33', '7'): ('4/1', '5/1'), ('lxx/swete/Ps/103/33', '8'): ('4/1', '5/1'), ('lxx/swete/Ps/103/33', '9'): ('4/1', '5/1'), ('lxx/swete/Ps/103/33', '10'): ('7/1',), ('lxx/swete/Ps/103/33', '11'): ('6/1',), ('mt/wlc/Lev/20/15', '13'): ('03Cs2/1',), ('mt/wlc/Lev/20/15', '12'): ('03QCd/1',), ('mt/wlc/Lev/20/15', '14'): ('03QCd/1',), ('mt/wlc/Lev/20/15', '15'): ('03QCd/1',), ('mt/wlc/Lev/20/16', '26'): ('03JSL/1',), ('mt/wlc/Lev/20/16', '24'): ('03qWL/1',), ('mt/wlc/Lev/20/16', '25'): ('03qWL/1',), ('mt/wlc/Lev/20/16', '27'): ('03qWL/1',), ('mt/wlc/Lev/20/16', '28'): ('03qWL/1',), ('mt/wlc/Lev/20/27', '19'): ('03BcP/1',), ('mt/wlc/Lev/20/27', '17'): ('03cFA/1',), ('mt/wlc/Lev/20/27', '18'): ('03cFA/1',), ('mt/wlc/Lev/20/27', '20'): ('03cFA/1',), ('mt/wlc/Lev/20/27', '21'): ('03cFA/1',), ('mt/wlc/Judg/13/22', '10'): ('0799n/1',), ('mt/wlc/Judg/13/22', '8'): ('07SnR/1',), ('mt/wlc/Judg/13/22', '9'): ('07SnR/1',), ('mt/wlc/Judg/13/22', '11'): ('07SnR/1',), ('mt/wlc/Judg/15/13', '13'): ('07Nbz/1',), ('mt/wlc/Judg/15/13', '11'): ('07Dh7/1',), ('mt/wlc/Judg/15/13', '12'): ('07Dh7/1',), ('mt/wlc/Judg/15/13', '14'): ('07Dh7/1',), ('mt/wlc/Ezek/3/18', '12'): ('26XQw/1',), ('mt/wlc/Ezek/3/18', '10'): ('26Ssi/1',), ('mt/wlc/Ezek/3/18', '11'): ('26Ssi/1',), ('mt/wlc/Ezek/3/18', '13'): ('26Ssi/1',)})
OT_GROUP_BATCH19=[('Leviticus 7:8', 'lxx/swete/Lev/7/8', '3/1', '4', 'indeed'), ('Leviticus 7:8', 'lxx/swete/Lev/7/8', '4/1', '3', 'he'), ('Leviticus 7:8', 'lxx/swete/Lev/7/8', '4/1', '5', 'eats'), ('Leviticus 7:8', 'lxx/swete/Lev/7/8', '12/1', '16', 'not'), ('Leviticus 7:8', 'lxx/swete/Lev/7/8', '13/1', '14', 'it'), ('Leviticus 7:8', 'lxx/swete/Lev/7/8', '13/1', '15', 'will'), ('Leviticus 7:8', 'lxx/swete/Lev/7/8', '13/1', '17', 'be'), ('Leviticus 7:8', 'lxx/swete/Lev/7/8', '13/1', '18', 'accepted'), ('Leviticus 7:8', 'lxx/swete/Lev/7/8', '18/1', '28', 'not'), ('Leviticus 7:8', 'lxx/swete/Lev/7/8', '19/1', '26', 'it'), ('Leviticus 7:8', 'lxx/swete/Lev/7/8', '20/1', '26', 'it'), ('Leviticus 7:8', 'lxx/swete/Lev/7/8', '19/1', '27', 'will'), ('Leviticus 7:8', 'lxx/swete/Lev/7/8', '20/1', '27', 'will'), ('Leviticus 7:8', 'lxx/swete/Lev/7/8', '19/1', '29', 'be'), ('Leviticus 7:8', 'lxx/swete/Lev/7/8', '20/1', '29', 'be'), ('Leviticus 7:8', 'lxx/swete/Lev/7/8', '19/1', '30', 'reckoned'), ('Leviticus 7:8', 'lxx/swete/Lev/7/8', '20/1', '30', 'reckoned'), ('Leviticus 19:20', 'lxx/swete/Lev/19/20', '17/1', '26', 'not'), ('Leviticus 19:20', 'lxx/swete/Lev/19/20', '18/1', '25', 'has'), ('Leviticus 19:20', 'lxx/swete/Lev/19/20', '18/1', '27', 'been'), ('Leviticus 19:20', 'lxx/swete/Lev/19/20', '18/1', '28', 'redeemed'), ('Leviticus 19:20', 'lxx/swete/Lev/19/20', '21/1', '34', 'not'), ('Leviticus 19:20', 'lxx/swete/Lev/19/20', '22/1', '33', 'has'), ('Leviticus 19:20', 'lxx/swete/Lev/19/20', '22/1', '35', 'been'), ('Leviticus 19:20', 'lxx/swete/Lev/19/20', '22/1', '36', 'given'), ('Leviticus 19:20', 'lxx/swete/Lev/19/20', '27/1', '50', 'not'), ('Leviticus 19:20', 'lxx/swete/Lev/19/20', '28/1', '48', 'They'), ('Leviticus 19:20', 'lxx/swete/Lev/19/20', '29/1', '48', 'They'), ('Leviticus 19:20', 'lxx/swete/Lev/19/20', '28/1', '49', 'shall'), ('Leviticus 19:20', 'lxx/swete/Lev/19/20', '29/1', '49', 'shall'), ('Leviticus 19:20', 'lxx/swete/Lev/19/20', '28/1', '51', 'die'), ('Leviticus 19:20', 'lxx/swete/Lev/19/20', '29/1', '51', 'die'), ('Leviticus 19:20', 'lxx/swete/Lev/19/20', '31/1', '55', 'not'), ('Leviticus 19:20', 'lxx/swete/Lev/19/20', '32/1', '53', 'she'), ('Leviticus 19:20', 'lxx/swete/Lev/19/20', '32/1', '54', 'was'), ('Leviticus 19:20', 'lxx/swete/Lev/19/20', '32/1', '56', 'freed'), ('Leviticus 25:53', 'lxx/swete/Lev/25/53', '2/1', '2', 'by'), ('Leviticus 25:53', 'lxx/swete/Lev/25/53', '3/1', '3', 'year'), ('Leviticus 25:53', 'lxx/swete/Lev/25/53', '4/1', '3', 'year')]
OT_GROUP_CASES+=OT_GROUP_BATCH19
OT_GROUP_REVERSE.update({('lxx/swete/Lev/7/8', '4'): ('3/1',), ('lxx/swete/Lev/7/8', '3'): ('4/1',), ('lxx/swete/Lev/7/8', '5'): ('4/1',), ('lxx/swete/Lev/7/8', '16'): ('12/1',), ('lxx/swete/Lev/7/8', '14'): ('13/1',), ('lxx/swete/Lev/7/8', '15'): ('13/1',), ('lxx/swete/Lev/7/8', '17'): ('13/1',), ('lxx/swete/Lev/7/8', '18'): ('13/1',), ('lxx/swete/Lev/7/8', '28'): ('18/1',), ('lxx/swete/Lev/7/8', '26'): ('19/1', '20/1'), ('lxx/swete/Lev/7/8', '27'): ('19/1', '20/1'), ('lxx/swete/Lev/7/8', '29'): ('19/1', '20/1'), ('lxx/swete/Lev/7/8', '30'): ('19/1', '20/1'), ('lxx/swete/Lev/19/20', '26'): ('17/1',), ('lxx/swete/Lev/19/20', '25'): ('18/1',), ('lxx/swete/Lev/19/20', '27'): ('18/1',), ('lxx/swete/Lev/19/20', '28'): ('18/1',), ('lxx/swete/Lev/19/20', '34'): ('21/1',), ('lxx/swete/Lev/19/20', '33'): ('22/1',), ('lxx/swete/Lev/19/20', '35'): ('22/1',), ('lxx/swete/Lev/19/20', '36'): ('22/1',), ('lxx/swete/Lev/19/20', '50'): ('27/1',), ('lxx/swete/Lev/19/20', '48'): ('28/1', '29/1'), ('lxx/swete/Lev/19/20', '49'): ('28/1', '29/1'), ('lxx/swete/Lev/19/20', '51'): ('28/1', '29/1'), ('lxx/swete/Lev/19/20', '55'): ('31/1',), ('lxx/swete/Lev/19/20', '53'): ('32/1',), ('lxx/swete/Lev/19/20', '54'): ('32/1',), ('lxx/swete/Lev/19/20', '56'): ('32/1',), ('lxx/swete/Lev/25/53', '2'): ('2/1',), ('lxx/swete/Lev/25/53', '3'): ('3/1', '4/1')})
OT_GROUP_BATCH20=[('Leviticus 19:35', 'lxx/swete/Lev/19/35', '1/1', '4', 'no'), ('Leviticus 19:35', 'lxx/swete/Lev/19/35', '2/1', '1', 'You'), ('Leviticus 19:35', 'lxx/swete/Lev/19/35', '3/1', '1', 'You'), ('Leviticus 19:35', 'lxx/swete/Lev/19/35', '2/1', '2', 'shall'), ('Leviticus 19:35', 'lxx/swete/Lev/19/35', '3/1', '2', 'shall'), ('Leviticus 19:35', 'lxx/swete/Lev/19/35', '2/1', '3', 'do'), ('Leviticus 19:35', 'lxx/swete/Lev/19/35', '3/1', '3', 'do'), ('Deuteronomy 14:21', 'lxx/swete/Deut/14/21', '13/1', '17', 'year'), ('Deuteronomy 14:21', 'lxx/swete/Deut/14/21', '14/1', '18', 'by'), ('Deuteronomy 14:21', 'lxx/swete/Deut/14/21', '15/1', '19', 'year'), ('Deuteronomy 14:22', 'mt/wlc/Deut/14/22', '05J2d/1', '3', 'faithfully'), ('Deuteronomy 14:22', 'mt/wlc/Deut/14/22', '05CqT/1', '1', 'You'), ('Deuteronomy 14:22', 'mt/wlc/Deut/14/22', '05CqT/1', '2', 'shall'), ('Deuteronomy 14:22', 'mt/wlc/Deut/14/22', '05CqT/1', '4', 'tithe'), ('Deuteronomy 15:20', 'mt/wlc/Deut/15/20', '05oAZ/1', '9', 'year'), ('Deuteronomy 15:20', 'mt/wlc/Deut/15/20', '05Fof/1', '10', 'by'), ('Deuteronomy 15:20', 'mt/wlc/Deut/15/20', '05Fof/2', '11', 'year'), ('Deuteronomy 15:20', 'lxx/swete/Deut/15/20', '5/1', '8', 'year'), ('Deuteronomy 15:20', 'lxx/swete/Deut/15/20', '6/1', '9', 'by'), ('Deuteronomy 15:20', 'lxx/swete/Deut/15/20', '7/1', '10', 'year'), ('Judges 11:40', 'mt/wlc/Judg/11/40', '0798g/1', '1', 'from'), ('Judges 11:40', 'mt/wlc/Judg/11/40', '0798g/2', '2', 'year'), ('Judges 11:40', 'mt/wlc/Judg/11/40', '07QQU/2', '3', 'to'), ('Judges 11:40', 'mt/wlc/Judg/11/40', '07QQU/1', '4', 'year'), ('Judges 11:40', 'lxx/swete/Judg/11/40', '1/1', '1', 'from'), ('Judges 11:40', 'lxx/swete/Judg/11/40', '2/1', '2', 'year'), ('Judges 11:40', 'lxx/swete/Judg/11/40', '3/1', '3', 'to'), ('Judges 11:40', 'lxx/swete/Judg/11/40', '4/1', '4', 'year'), ('2 Chronicles 9:24', 'mt/wlc/2Chr/9/24', '14AKQ/1', '30', 'year'), ('2 Chronicles 9:24', 'mt/wlc/2Chr/9/24', '14c7n/1', '30', 'year'), ('2 Chronicles 9:24', 'mt/wlc/2Chr/9/24', '14qqw/1', '31', 'by'), ('2 Chronicles 9:24', 'mt/wlc/2Chr/9/24', '14qqw/2', '32', 'year'), ('2 Chronicles 9:24', 'lxx/swete/2Chr/9/24', '23/1', '29', 'year'), ('2 Chronicles 9:24', 'lxx/swete/2Chr/9/24', '21/1', '30', 'by'), ('2 Chronicles 9:24', 'lxx/swete/2Chr/9/24', '22/1', '30', 'by'), ('2 Chronicles 9:24', 'lxx/swete/2Chr/9/24', '24/1', '31', 'year')]
OT_GROUP_CASES+=OT_GROUP_BATCH20
OT_GROUP_REVERSE.update({('lxx/swete/Lev/19/35', '4'): ('1/1',), ('lxx/swete/Lev/19/35', '1'): ('2/1', '3/1'), ('lxx/swete/Lev/19/35', '2'): ('2/1', '3/1'), ('lxx/swete/Lev/19/35', '3'): ('2/1', '3/1'), ('lxx/swete/Deut/14/21', '17'): ('13/1',), ('lxx/swete/Deut/14/21', '18'): ('14/1',), ('lxx/swete/Deut/14/21', '19'): ('15/1',), ('mt/wlc/Deut/14/22', '3'): ('05J2d/1',), ('mt/wlc/Deut/14/22', '1'): ('05CqT/1',), ('mt/wlc/Deut/14/22', '2'): ('05CqT/1',), ('mt/wlc/Deut/14/22', '4'): ('05CqT/1',), ('mt/wlc/Deut/15/20', '9'): ('05oAZ/1',), ('mt/wlc/Deut/15/20', '10'): ('05Fof/1',), ('mt/wlc/Deut/15/20', '11'): ('05Fof/2',), ('lxx/swete/Deut/15/20', '8'): ('5/1',), ('lxx/swete/Deut/15/20', '9'): ('6/1',), ('lxx/swete/Deut/15/20', '10'): ('7/1',), ('mt/wlc/Judg/11/40', '1'): ('0798g/1',), ('mt/wlc/Judg/11/40', '2'): ('0798g/2',), ('mt/wlc/Judg/11/40', '3'): ('07QQU/2',), ('mt/wlc/Judg/11/40', '4'): ('07QQU/1',), ('lxx/swete/Judg/11/40', '1'): ('1/1',), ('lxx/swete/Judg/11/40', '2'): ('2/1',), ('lxx/swete/Judg/11/40', '3'): ('3/1',), ('lxx/swete/Judg/11/40', '4'): ('4/1',), ('mt/wlc/2Chr/9/24', '30'): ('14AKQ/1', '14c7n/1'), ('mt/wlc/2Chr/9/24', '31'): ('14qqw/1',), ('mt/wlc/2Chr/9/24', '32'): ('14qqw/2',), ('lxx/swete/2Chr/9/24', '29'): ('23/1',), ('lxx/swete/2Chr/9/24', '30'): ('21/1', '22/1'), ('lxx/swete/2Chr/9/24', '31'): ('24/1',)})
SWETE_LOOKUP_BATCH22=[('1 Samuel 28:6', 'lxx/swete/1Sam/28/6', 'lxx/swete/1Sam/28/6/src/5/1', 'Κύρου', 'lxx/swete/1Sam/28/6/direct/5', 'Kyrou', ['lxx/swete/1Sam/28/6/src/5/1'], None), ('1 Samuel 28:6', 'lxx/swete/1Sam/28/6', 'lxx/swete/1Sam/28/6/src/10/1', 'κύριος', 'lxx/swete/1Sam/28/6/direct/9', 'Lord', ['lxx/swete/1Sam/28/6/src/10/1'], 'κύριος')]
SWETE_LOOKUP_CASES+=SWETE_LOOKUP_BATCH22
OT_GROUP_BATCH22=[('Deuteronomy 4:42', 'mt/wlc/Deut/4/42', '05ToF/2', '11', 'did'), ('Deuteronomy 4:42', 'mt/wlc/Deut/4/42', '055TM/1', '11', 'did'), ('Deuteronomy 4:42', 'mt/wlc/Deut/4/42', '05R76/1', '12', 'not'), ('Deuteronomy 4:42', 'mt/wlc/Deut/4/42', '05ToF/2', '13', 'hate'), ('Deuteronomy 4:42', 'mt/wlc/Deut/4/42', '055TM/1', '13', 'hate'), ('Deuteronomy 4:42', 'mt/wlc/Deut/4/42', '05cH4/1', '14', 'him'), ('Deuteronomy 4:42', 'mt/wlc/Deut/4/42', '05cH4/2', '14', 'him')]
OT_GROUP_CASES+=OT_GROUP_BATCH22
OT_GROUP_REVERSE.update({('mt/wlc/Deut/4/42', '11'): ('05ToF/2', '055TM/1'), ('mt/wlc/Deut/4/42', '12'): ('05R76/1',), ('mt/wlc/Deut/4/42', '13'): ('05ToF/2', '055TM/1'), ('mt/wlc/Deut/4/42', '14'): ('05cH4/1', '05cH4/2')})
OT_GROUP_BATCH23=[('1 Samuel 14:1', 'mt/wlc/1Sam/14/1', '09C4T/1', '35', 'on'), ('1 Samuel 14:1', 'mt/wlc/1Sam/14/1', '09ErU/1', '36', 'the'), ('1 Samuel 14:1', 'mt/wlc/1Sam/14/1', '09ErU/1', '37', 'other'), ('1 Samuel 14:1', 'mt/wlc/1Sam/14/1', '09C4T/2', '38', 'side'), ('2 Kings 5:14', 'mt/wlc/2Kgs/5/14', '12CTn/2', '29', 'flesh'), ('2 Kings 5:14', 'mt/wlc/2Kgs/5/14', '12CTn/2', '30', 'of'), ('2 Kings 10:24', 'mt/wlc/2Kgs/10/24', '12fDt/1', '39', 'into'), ('2 Kings 10:24', 'mt/wlc/2Kgs/10/24', '12Zsb/2', '40', 'your'), ('2 Kings 10:24', 'mt/wlc/2Kgs/10/24', '12Zsb/1', '41', 'hands'), ('2 Chronicles 8:13', 'mt/wlc/2Chr/8/13', '14159/2', '2', 'according'), ('2 Chronicles 8:13', 'mt/wlc/2Chr/8/13', '14159/2', '3', 'to'), ('2 Chronicles 8:13', 'mt/wlc/2Chr/8/13', '14yeC/1', '4', 'each'), ('2 Chronicles 8:13', 'mt/wlc/2Chr/8/13', '14Wj8/1', '4', 'each'), ('2 Chronicles 8:13', 'mt/wlc/2Chr/8/13', '14Wj8/2', '4', 'each'), ('2 Chronicles 8:13', 'mt/wlc/2Chr/8/13', '14yeC/1', '5', 'day’s'), ('2 Chronicles 8:13', 'mt/wlc/2Chr/8/13', '14Wj8/1', '5', 'day’s'), ('2 Chronicles 8:13', 'mt/wlc/2Chr/8/13', '14Wj8/2', '5', 'day’s'), ('2 Chronicles 8:13', 'mt/wlc/2Chr/8/13', '14159/3', '6', 'requirement'), ('Job 6:28', 'mt/wlc/Job/6/28', '18QR7/2', '14', 'to'), ('Job 6:28', 'mt/wlc/Job/6/28', '18388/1', '16', 'face'), ('2 Kings 5:14', 'mt/wlc/2Kgs/5/14', '12qkk/1', '26', 'flesh')]
OT_GROUP_CASES+=OT_GROUP_BATCH23
OT_GROUP_REVERSE.update({('mt/wlc/1Sam/14/1', '35'): ('09C4T/1',), ('mt/wlc/1Sam/14/1', '36'): ('09ErU/1',), ('mt/wlc/1Sam/14/1', '37'): ('09ErU/1',), ('mt/wlc/1Sam/14/1', '38'): ('09C4T/2',), ('mt/wlc/2Kgs/5/14', '29'): ('12CTn/2',), ('mt/wlc/2Kgs/5/14', '30'): ('12CTn/2',), ('mt/wlc/2Kgs/10/24', '39'): ('12fDt/1',), ('mt/wlc/2Kgs/10/24', '40'): ('12Zsb/2',), ('mt/wlc/2Kgs/10/24', '41'): ('12Zsb/1',), ('mt/wlc/2Chr/8/13', '2'): ('14159/2',), ('mt/wlc/2Chr/8/13', '3'): ('14159/2',), ('mt/wlc/2Chr/8/13', '4'): ('14yeC/1', '14Wj8/1', '14Wj8/2'), ('mt/wlc/2Chr/8/13', '5'): ('14yeC/1', '14Wj8/1', '14Wj8/2'), ('mt/wlc/2Chr/8/13', '6'): ('14159/3',), ('mt/wlc/Job/6/28', '14'): ('18QR7/2',), ('mt/wlc/Job/6/28', '16'): ('18388/1',), ('mt/wlc/2Kgs/5/14', '26'): ('12qkk/1',)})
OT_GROUP_BATCH24=[('Genesis 26:18', 'mt/wlc/Gen/26/18', '01Gog/1', '37', 'the'), ('Genesis 26:18', 'mt/wlc/Gen/26/18', '01Gog/1', '38', 'same'), ('Genesis 26:18', 'mt/wlc/Gen/26/18', '01wZ1/1', '39', 'names'), ('Genesis 26:18', 'mt/wlc/Gen/26/18', '01Gog/2', '39', 'names'), ('2 Kings 9:2', 'mt/wlc/2Kgs/9/2', '12Qiq/1', '42', 'inner'), ('2 Kings 9:2', 'mt/wlc/2Kgs/9/2', '12oVd/1', '43', 'room'), ('2 Kings 9:2', 'mt/wlc/2Kgs/9/2', '12Qiq/2', '43', 'room'), ('Ezekiel 20:9', 'mt/wlc/Ezek/20/9', '26Z42/1', '37', 'in'), ('Ezekiel 20:9', 'mt/wlc/Ezek/20/9', '26Z42/3', '38', 'their'), ('Ezekiel 20:9', 'mt/wlc/Ezek/20/9', '26Z42/2', '39', 'sight')]
OT_GROUP_CASES+=OT_GROUP_BATCH24
OT_GROUP_REVERSE.update({('mt/wlc/Gen/26/18', '37'): ('01Gog/1',), ('mt/wlc/Gen/26/18', '38'): ('01Gog/1',), ('mt/wlc/Gen/26/18', '39'): ('01wZ1/1', '01Gog/2'), ('mt/wlc/2Kgs/9/2', '42'): ('12Qiq/1',), ('mt/wlc/2Kgs/9/2', '43'): ('12oVd/1', '12Qiq/2'), ('mt/wlc/Ezek/20/9', '37'): ('26Z42/1',), ('mt/wlc/Ezek/20/9', '38'): ('26Z42/3',), ('mt/wlc/Ezek/20/9', '39'): ('26Z42/2',)})
OT_GROUP_BATCH25=[('Genesis 39:11', 'mt/wlc/Gen/39/11', '01Xr8/1', '24', 'men'), ('Genesis 39:11', 'mt/wlc/Gen/39/11', '01evS/2', '24', 'men'), ('Genesis 39:11', 'mt/wlc/Gen/39/11', '01evS/1', '25', 'of'), ('Numbers 1:4', 'mt/wlc/Num/1/4', '04NQN/1', '2', 'one'), ('Numbers 1:4', 'mt/wlc/Num/1/4', '04uLf/1', '2', 'one'), ('Numbers 1:4', 'mt/wlc/Num/1/4', '04NQN/1', '3', 'man'), ('Numbers 1:4', 'mt/wlc/Num/1/4', '04uLf/1', '3', 'man'), ('Numbers 1:4', 'mt/wlc/Num/1/4', '04NQN/1', '5', 'each'), ('Numbers 1:4', 'mt/wlc/Num/1/4', '04uLf/1', '5', 'each'), ('Numbers 1:4', 'mt/wlc/Num/1/4', '04kA7/1', '4', 'from'), ('Leviticus 2:11', 'lxx/swete/Lev/2/11', '17/1', '22', 'you'), ('Leviticus 2:11', 'lxx/swete/Lev/2/11', '18/1', '22', 'you'), ('Leviticus 2:11', 'lxx/swete/Lev/2/11', '17/1', '23', 'will'), ('Leviticus 2:11', 'lxx/swete/Lev/2/11', '18/1', '23', 'will'), ('Leviticus 2:11', 'lxx/swete/Lev/2/11', '17/1', '25', 'bring'), ('Leviticus 2:11', 'lxx/swete/Lev/2/11', '18/1', '25', 'bring'), ('Leviticus 2:11', 'lxx/swete/Lev/2/11', '16/1', '24', 'not'), ('Leviticus 22:4', 'mt/wlc/Lev/22/4', '03Nkg/1', '9', 'who'), ('Leviticus 22:4', 'mt/wlc/Lev/22/4', '03Nkg/2', '9', 'who'), ('Leviticus 22:4', 'mt/wlc/Lev/22/4', '03Amk/1', '19', 'shall'), ('Leviticus 22:4', 'mt/wlc/Lev/22/4', '03kUz/1', '20', 'not'), ('Leviticus 22:4', 'mt/wlc/Lev/22/4', '03Amk/1', '21', 'eat')]
OT_GROUP_CASES+=OT_GROUP_BATCH25
OT_GROUP_REVERSE.update({('mt/wlc/Gen/39/11', '24'): ('01Xr8/1', '01evS/2'), ('mt/wlc/Gen/39/11', '25'): ('01evS/1',), ('mt/wlc/Num/1/4', '2'): ('04NQN/1', '04uLf/1'), ('mt/wlc/Num/1/4', '3'): ('04NQN/1', '04uLf/1'), ('mt/wlc/Num/1/4', '5'): ('04NQN/1', '04uLf/1'), ('mt/wlc/Num/1/4', '4'): ('04kA7/1',), ('lxx/swete/Lev/2/11', '22'): ('17/1', '18/1'), ('lxx/swete/Lev/2/11', '23'): ('17/1', '18/1'), ('lxx/swete/Lev/2/11', '25'): ('17/1', '18/1'), ('lxx/swete/Lev/2/11', '24'): ('16/1',), ('mt/wlc/Lev/22/4', '9'): ('03Nkg/1', '03Nkg/2'), ('mt/wlc/Lev/22/4', '19'): ('03Amk/1',), ('mt/wlc/Lev/22/4', '20'): ('03kUz/1',), ('mt/wlc/Lev/22/4', '21'): ('03Amk/1',)})
CASES=[('1 Kings 17:1', 'mt/wlc/1Kgs/17/1', '11kYz/1', '26', 'before'), ('1 Kings 17:1', 'mt/wlc/1Kgs/17/1', '11kYz/2', '26', 'before'), ('1 Kings 17:1', 'mt/wlc/1Kgs/17/1', '11ya6/1', '27', 'whom'), ('1 Kings 17:1', 'mt/wlc/1Kgs/17/1', '11kYz/3', '27', 'whom'), ('1 Kings 18:15', 'mt/wlc/1Kgs/18/15', '11Wsa/1', '11', 'before'), ('1 Kings 18:15', 'mt/wlc/1Kgs/18/15', '11Wsa/2', '11', 'before'), ('1 Kings 18:15', 'mt/wlc/1Kgs/18/15', '11yvt/1', '12', 'whom'), ('1 Kings 18:15', 'mt/wlc/1Kgs/18/15', '11Wsa/3', '12', 'whom'), ('2 Kings 3:14', 'mt/wlc/2Kgs/3/14', '12Qq3/1', '11', 'before'), ('2 Kings 3:14', 'mt/wlc/2Kgs/3/14', '12Qq3/2', '11', 'before'), ('2 Kings 3:14', 'mt/wlc/2Kgs/3/14', '12Y6k/1', '12', 'whom'), ('2 Kings 3:14', 'mt/wlc/2Kgs/3/14', '12Qq3/3', '12', 'whom'), ('2 Kings 5:16', 'mt/wlc/2Kgs/5/16', '12w3o/1', '9', 'before'), ('2 Kings 5:16', 'mt/wlc/2Kgs/5/16', '12w3o/2', '9', 'before'), ('2 Kings 5:16', 'mt/wlc/2Kgs/5/16', '12orY/1', '10', 'whom'), ('2 Kings 5:16', 'mt/wlc/2Kgs/5/16', '12w3o/3', '10', 'whom'), ('Psalms 77:8', 'mt/wlc/Ps/77/8', '19qun/2', '8', 'never'), ('Psalms 77:8', 'mt/wlc/Ps/77/8', '195kJ/1', '8', 'never'), ('Psalms 77:8', 'mt/wlc/Ps/77/8', '19ezp/1', '9', 'show'), ('Psalms 77:8', 'mt/wlc/Ps/77/8', '19ezp/2', '9', 'show'), ('Psalms 76:8', 'lxx/swete/Ps/76/8', '8/1', '8', 'never'), ('Psalms 76:8', 'lxx/swete/Ps/76/8', '9/1', '8', 'never'), ('Psalms 76:8', 'lxx/swete/Ps/76/8', '10/1', '9', 'show'), ('Psalms 76:8', 'lxx/swete/Ps/76/8', '11/1', '9', 'show'), ('Psalms 77:68', 'lxx/swete/Ps/77/68', '6/1', '11', 'Mount'), ('Psalms 77:68', 'lxx/swete/Ps/77/68', '7/1', '11', 'Mount'), ('Psalms 77:68', 'lxx/swete/Ps/77/68', '8/1', '12', 'Zion'), ('Psalms 77:68', 'lxx/swete/Ps/77/68', '9/1', '12', 'Zion'), ('Joshua 8:20', 'lxx/swete/Josh/8/20', '6/1', '8', 'behind'), ('Joshua 8:20', 'lxx/swete/Josh/8/20', '7/1', '8', 'behind'), ('Joshua 8:20', 'lxx/swete/Josh/8/20', '8/1', '8', 'behind'), ('Joshua 8:20', 'lxx/swete/Josh/8/20', '9/1', '9', 'them'), ('Judges 17:10', 'lxx/swete/Judg/17/10', '31/1', '39', 'your'), ('Judges 17:10', 'lxx/swete/Judg/17/10', '28/1', '40', 'living'), ('Judges 17:10', 'lxx/swete/Judg/17/10', '29/1', '40', 'living'), ('Judges 17:10', 'lxx/swete/Judg/17/10', '30/1', '40', 'living'), ('1 Kings 9:7', 'mt/wlc/1Kgs/9/7', '11gS3/1', '32', 'from'), ('1 Kings 9:7', 'mt/wlc/1Kgs/9/7', '11gS3/2', '32', 'from'), ('1 Kings 9:7', 'mt/wlc/1Kgs/9/7', '11WLs/1', '32', 'from'), ('1 Kings 9:7', 'mt/wlc/1Kgs/9/7', '11WLs/2', '34', 'me'), ('2 Kings 17:18', 'mt/wlc/2Kgs/17/18', '12KFH/1', '13', 'from'), ('2 Kings 17:18', 'mt/wlc/2Kgs/17/18', '12KFH/2', '13', 'from'), ('2 Kings 17:18', 'mt/wlc/2Kgs/17/18', '128ey/2', '14', 'his'), ('2 Kings 17:18', 'mt/wlc/2Kgs/17/18', '128ey/1', '15', 'presence'), ('1 Chronicles 29:12', 'mt/wlc/1Chr/29/12', '13bQJ/1', '8', 'from'), ('1 Chronicles 29:12', 'mt/wlc/1Chr/29/12', '13bQJ/2', '8', 'from'), ('1 Chronicles 29:12', 'mt/wlc/1Chr/29/12', '13bQJ/3', '8', 'from'), ('1 Chronicles 29:12', 'mt/wlc/1Chr/29/12', '13bQJ/4', '10', 'you'), ('2 Chronicles 6:16', 'mt/wlc/2Chr/6/16', '14wfG/1', '37', 'from'), ('2 Chronicles 6:16', 'mt/wlc/2Chr/6/16', '14wfG/2', '37', 'from'), ('2 Chronicles 6:16', 'mt/wlc/2Chr/6/16', '14wfG/3', '37', 'from'), ('2 Chronicles 6:16', 'mt/wlc/2Chr/6/16', '14wfG/4', '39', 'me'), ('2 Chronicles 7:20', 'mt/wlc/2Chr/7/20', '14u7g/1', '29', 'from'), ('2 Chronicles 7:20', 'mt/wlc/2Chr/7/20', '14u7g/2', '29', 'from'), ('2 Chronicles 7:20', 'mt/wlc/2Chr/7/20', '14F46/2', '30', 'my'), ('2 Chronicles 7:20', 'mt/wlc/2Chr/7/20', '14F46/1', '31', 'presence'), ('Isaiah 57:16', 'mt/wlc/Isa/57/16', '23GiU/1', '21', 'before'), ('Isaiah 57:16', 'mt/wlc/Isa/57/16', '23GiU/2', '21', 'before'), ('Isaiah 57:16', 'mt/wlc/Isa/57/16', '23GiU/3', '21', 'before'), ('Isaiah 57:16', 'mt/wlc/Isa/57/16', '23GiU/4', '22', 'me'), ('Jeremiah 7:15', 'mt/wlc/Jer/7/15', '24PbF/1', '7', 'from'), ('Jeremiah 7:15', 'mt/wlc/Jer/7/15', '24PbF/2', '7', 'from'), ('Jeremiah 7:15', 'mt/wlc/Jer/7/15', '24suR/1', '7', 'from'), ('Jeremiah 7:15', 'mt/wlc/Jer/7/15', '24suR/2', '9', 'me'), ('2 Kings 17:18', 'mt/wlc/2Kgs/17/18', '128ey/2', '16', 'him', 'literal')]+[
 ('Isaiah 36:6', 'mt/wlc/Isa/36/6', '23k8D/2', '10', 'this'),
 ('Isaiah 36:6', 'mt/wlc/Isa/36/6', '23DwY/1', '11', 'crushed'),
 ('Isaiah 36:6', 'mt/wlc/Isa/36/6', '23d6q/1', '12', 'reed'),
 ('Ezekiel 20:9', 'mt/wlc/Ezek/20/9', '26MMi/2', '24', 'among'),
 ('Ezekiel 20:9', 'mt/wlc/Ezek/20/9', '26MMi/3', '25', 'whom'),
 ('Ezekiel 36:7', 'mt/wlc/Ezek/36/7', '26cgf/2', '17', 'around'),
 ('Ezekiel 36:7', 'mt/wlc/Ezek/36/7', '26Kud/2', '18', 'you'),

 ('Numbers 5:3','mt/wlc/Num/5/3','04xhx/2','2','male'),
 ('Numbers 5:3','mt/wlc/Num/5/3','046mu/1','4','female'),
 ('Numbers 5:3','lxx/swete/Num/5/3','2/1','2','male'),
 ('Numbers 5:3','lxx/swete/Num/5/3','4/1','4','female'),
 ('Numbers 26:65','lxx/swete/Num/26/65','12/1','22','remained'),
 ('Numbers 26:65','lxx/swete/Num/26/65','16/1','21','one'),
 ('Joshua 24:31','mt/wlc/Josh/24/31','06sh6/1','21','Joshua'),
 ('Nehemiah 7:69','mt/wlc/Neh/7/69','16fPE/1','27','thirty','literal'),
 ('Nehemiah 20:33','lxx/swete/Neh/20/33','36/1','55','God'),
 ('Exodus 23:13','lxx/swete/Exod/23/13','9/1','19','gods'),
 ('2 Chronicles 28:25','lxx/swete/2Chr/28/25','12/1','16','gods'),
 ('Job 6:10','lxx/swete/Job/6/10','20/1','31','God'),
 ('Malachi 2:14','lxx/swete/Mal/2/14','25/1','35','covenant'),
 ('Isaiah 36:6','lxx/swete/Isa/36/6','11/1','7','this'),
 ('Isaiah 36:6','lxx/swete/Isa/36/6','5/1','10','staff'),
 ('Isaiah 36:6','lxx/swete/Isa/36/6','7/1','9','reed'),
 ('Isaiah 36:6','lxx/swete/Isa/36/6','9/1','8','broken'),
 ('Isaiah 40:10','lxx/swete/Isa/40/10','2/1','3','Lord'),
 ('Isaiah 40:10','lxx/swete/Isa/40/10','3/1','4','Lord'),
 ('1 Samuel 20:25','mt/wlc/1Sam/20/25','09Rir/1','13','the'),
 ('Genesis 2:4','mt/wlc/Gen/2/4','01gcK/1','20','Yahweh'),
 ('Genesis 35:11','mt/wlc/Gen/35/11','01HGx/1','11','Almighty'),
 ('1 Samuel 1:11','mt/wlc/1Sam/1/11','09J9J/1','7','hosts','literal'),
 ('Isaiah 12:2','mt/wlc/Isa/12/2','234wq/1','18','Yah'),
 ('Isaiah 47:1','mt/wlc/Isa/47/1','23q4X/1','33','called'),
 ('Isaiah 47:5','mt/wlc/Isa/47/5','23tt5/1','19','called'),
 ('Ezekiel 11:20','mt/wlc/Ezek/11/20','26QuN/2','25','people'),
 ('Ezekiel 11:20','lxx/swete/Ezek/11/20','19/1','25','people'),
 ('Daniel 4:14','mt/wlc/Dan/4/14','276Bi/1','20','holy'),
 ('Daniel 4:31','mt/wlc/Dan/4/31','27pMk/2','41','whose'),
 ('2 Chronicles 32:26','mt/wlc/2Chr/32/26','14eAq/2','7','his'),
 ('1 Chronicles 12:40','lxx/swete/1Chr/12/40','4/1','3','their'),
 ('Deuteronomy 1:2','lxx/swete/Deut/1/2','2/1','5','days'),
 ('1 Samuel 2:33','lxx/swete/1Sam/2/33','21/1','31','house'),
 ('Job 4:2','lxx/swete/Job/4/2','9/1','21','words'),
 ('Job 7:11','lxx/swete/Job/7/11','15/1','26','soul'),
 ('Job 9:30','lxx/swete/Job/9/30','7/1','14','hands'),
 ('Leviticus 25:16','lxx/swete/Lev/25/16','22/1','41','crops'),
 ('Leviticus 27:28','lxx/swete/Lev/27/28','22/1','32','holding'),
 ('Hosea 10:13','lxx/swete/Hos/10/13','21/1','29','strength'),
 ('Deuteronomy 24:2','lxx/swete/Deut/24/2','4/1','9','man'),
 ('2 Samuel 15:16','lxx/swete/2Sam/15/16','11/1','13','feet'),
 ('2 Samuel 15:18','lxx/swete/2Sam/15/18','71/1','90','feet'),
 ('2 Chronicles 31:16','lxx/swete/2Chr/31/16','22/1','37','divisions'),
 ('Job 4:4','lxx/swete/Job/4/4','5/1','14','knees'),
 ('Ecclesiastes 7:16','lxx/swete/Eccl/7/16','6/1','9','futility'),
 ('Isaiah 5:18','lxx/swete/Isa/5/18','11/1','23','yoke'),
 ('Habakkuk 3:6','lxx/swete/Hab/3/6','2/1','5','feet'),
 ('Exodus 36:38','lxx/swete/Exod/36/38','10/1','15','gold'),
 ('Numbers 13:21','lxx/swete/Num/13/21','10/1','15','Are'),
 ('Judges 12:5','lxx/swete/Judg/12/5','25/1','36','Are'),
 ('2 Kings 2:11','lxx/swete/2Kgs/2/11','5/1','6','went'),
 ('Esther 6:10','lxx/swete/Esth/6/10','25/1','33','what'),
 ('Ezekiel 42:16','mt/wlc/Ezek/42/16','26gFR/2','12','reed'),
 ('Ezekiel 42:16','mt/wlc/Ezek/42/16','26MkT/2','21','reed'),
]
SWETE_VERB_PERSON_CASES=[('Exodus 28:6', 'lxx/swete/Exod/28/6', ('2/1', '3/1'), ('ποιήσου', 'σιν'), (2, 2), ('they', 'shall', 'make'), 'FRAGMENT'), ('Leviticus 21:7', 'lxx/swete/Lev/21/7', ('20/1',), ('ἁγιάσει',), (25, 33), ('he', 'shall', 'sanctify'), 'V.FUT.ACT.IND.3SG'), ('Ezekiel 13:23', 'lxx/swete/Ezek/13/23', ('22/1',), ('γνώσεσθε',), (32, 30), ('you', 'will', 'know'), 'V.FUT.MID.IND.2PL'), ('Exodus 3:7', 'lxx/swete/Exod/3/7', ('20/1',), ('ἀκήκοα',), (25, 23), ('I', 'have', 'heard'), 'V.PERF.ACT.IND.1SG'), ('Deuteronomy 8:18', 'lxx/swete/Deut/8/18', ('18/1',), ('στήσῃ',), (23, 23), ('he', 'may', 'establish'), 'V.AOR.ACT.SUBJ.3SG'), ('Deuteronomy 9:5', 'lxx/swete/Deut/9/5', ('34/1',), ('στήσῃ',), (45, 45), ('he', 'may', 'establish'), 'V.AOR.ACT.SUBJ.3SG'), ('Deuteronomy 29:13', 'lxx/swete/Deut/29/13', ('2/1',), ('στήσῃ',), (3, 3), ('he', 'may', 'establish'), 'V.AOR.ACT.SUBJ.3SG'), ('Daniel 4:10', 'lxx/swete-old-greek/Dan/4/10', ('1/1',), ('ἐθεώρουν',), (1, 1), ('I', 'was', 'watching'), 'V.IMPF.ACT.IND.1SG'), ('Daniel 7:2', 'lxx/swete-old-greek/Dan/7/2', ('5/1',), ('ἐθεώρουν',), (5, 5), ('I', 'was', 'watching'), 'V.IMPF.ACT.IND.1SG'), ('Daniel 7:4', 'lxx/swete-old-greek/Dan/7/4', ('9/1',), ('ἐθεώρουν',), (11, 16), ('I', 'watched'), 'V.IMPF.ACT.IND.1SG'), ('Daniel 7:6', 'lxx/swete-old-greek/Dan/7/6', ('4/1',), ('ἐθεώρουν',), (5, 5), ('I', 'was', 'watching'), 'V.IMPF.ACT.IND.1SG'), ('Daniel 7:7', 'lxx/swete-old-greek/Dan/7/7', ('4/1',), ('ἐθεώρουν',), (5, 5), ('I', 'was', 'watching'), 'V.IMPF.ACT.IND.1SG'), ('Daniel 7:9', 'lxx/swete-old-greek/Dan/7/9', ('1/1',), ('ἐθεώρουν',), (1, 1), ('I', 'was', 'watching'), 'V.IMPF.ACT.IND.1SG'), ('Daniel 7:11', 'lxx/swete-old-greek/Dan/7/11', ('1/1',), ('ἐθεώρουν',), (1, 2), ('I', 'was', 'watching'), 'V.IMPF.ACT.IND.1SG'), ('Daniel 7:13', 'lxx/swete-old-greek/Dan/7/13', ('1/1',), ('ἐθεώρουν',), (1, 1), ('I', 'was', 'watching'), 'V.IMPF.ACT.IND.1SG'), ('Daniel 3:94', 'lxx/swete-old-greek/Dan/3/94', ('14/1',), ('ἐθεώρουν',), (18, 20), ('they', 'observed'), 'V.IMPF.ACT.IND.3PL')]
SWETE_VERB_PERSON_BATCH27=[('Job 31:18', 'lxx/swete/Job/31/18', ('5/1',), ('ἐξέτρεφον',), (5, 5), ('I', 'was', 'bringing', 'up'), 'V.IMPF.ACT.IND.1SG'), ('Job 33:27', 'lxx/swete/Job/33/27', ('16/1',), ('ἥμαρτον',), (24, 31), ('I', 'sinned'), 'V.AOR.ACT.IND.1SG'), ('Psalms 93:18', 'lxx/swete/Ps/93/18', ('2/1',), ('ἔλεγον',), (2, 1), ('I', 'was', 'saying'), 'V.IMPF.ACT.IND.1SG'), ('Proverbs 1:24', 'lxx/swete/Prov/1/24', ('2/1',), ('ἐκάλουν',), (2, 2), ('I', 'was', 'calling'), 'V.IMPF.ACT.IND.1SG'), ('Daniel 9:22', 'lxx/swete-old-greek/Dan/9/22', ('11/1',), ('ἐξῆλθον',), (14, 16), ('I', 'have', 'come', 'out'), 'V.AOR.ACT.IND.1SG'), ('Zechariah 10:2', 'lxx/swete/Zech/10/2', ('15/1',), ('ἐλάλουν',), (16, 16), ('they', 'were', 'speaking'), 'V.IMPF.ACT.IND.3PL')]
SWETE_VERB_PERSON_CASES+=SWETE_VERB_PERSON_BATCH27
SWETE_VERB_TARGET_OVERRIDES={('lxx/swete/Job/31/18', 'direct'): [(5, 'I'), (6, 'was'), (7, 'bringing'), (9, 'up')], ('lxx/swete/Job/33/27', 'direct'): [(31, 'I'), (32, 'had'), (33, 'sinned')]}
PARTIAL_FINITE_VERB_CASES={'mt/wlc/Job/2/13': ('Job 2:13',
                     {30: 'was', 31: 'very', 32: 'great'},
                     {'18AF1/1': [31], '18qTT/1': [30, 32]},
                     {'18qTT/1': [27, 28], '18AF1/1': [31]}),
 'mt/wlc/Amos/4/2': ('Amos 4:2',
                     {20: 'he', 21: 'will', 22: 'carry', 23: 'you', 24: 'away'},
                     {'30njg/1': [], '30L6G/2': [23], '30njg/2': [20, 21, 22, 24]},
                     {'30njg/1': [18], '30njg/2': [19, 20, 21, 22], '30L6G/2': [26]}),
 'mt/wlc/Deut/3/3': ('Deuteronomy 3:3',
                     {27: 'no', 28: 'one', 29: 'of', 30: 'his', 31: 'survived'},
                     {'05NH6/1': [27], '05sgH/1': [29], '05sgH/2': [30], '057YZ/1': [28, 31], '05PP2/1': [31]},
                     {'05NH6/1': [24],
                      '05PP2/1': [26],
                      '05sgH/1': [27],
                      '05sgH/2': [28],
                      '057YZ/1': [29, 30]}),
 'lxx/swete/Deut/31/2': ('Deuteronomy 31:2',
                         {18: 'I',
                          19: 'will',
                          20: 'not',
                          21: 'be',
                          22: 'able',
                          23: 'to',
                          24: 'go',
                          25: 'in',
                          27: 'go',
                          28: 'out',
                          29: 'any',
                          30: 'longer'},
                         {'12/1': [20],
                          '14/1': [29, 30],
                          '17/1': [27, 28],
                          '13/1': [18, 19, 21, 22],
                          '15/1': [23, 24, 25]},
                         {'12/1': [15],
                          '13/1': [16, 17, 18, 19],
                          '14/1': [20, 21],
                          '15/1': [22, 23, 24],
                          '17/1': [26, 27, 28]}),
 'lxx/swete/2Kgs/1/13': ('2 Kings 1:13',
                         {4: 'did', 5: 'so', 6: 'again'},
                         {'2/1': [4, 5], '5/1': [6]},
                         {'2/1': [2, 3], '5/1': [6]})}
COMPOUND_NUMBER_LINK_CASES={'mt/wlc/Gen/5/5': ('Genesis 5:5',
                    {11: '930'},
                    {'01BBm/1': [11], '01qKL/1': [11], '01p4D/1': [11], '01p4D/2': [11]},
                    {'01BBm/1': [10], '01qKL/1': [11], '01p4D/1': [13], '01p4D/2': [14]}),
 'lxx/swete/Exod/39/2': ('Exodus 39:2',
                         {18: '1,775'},
                         {'13/1': [18], '14/1': [18], '15/1': [18], '16/1': [18]},
                         {'13/1': [17, 18], '14/1': [19, 20], '15/1': [21], '16/1': [22]}),
 'lxx/swete/Num/31/32': ('Numbers 31:32',
                         {27: 'seventy-five', 28: 'thousand'},
                         {'19/1': [27], '20/1': [27], '21/1': [27], '22/1': [28]},
                         {'19/1': [25], '20/1': [26], '21/1': [27], '22/1': [28]}),
 'mt/wlc/Num/31/33': ('Numbers 31:33',
                      {2: 'seventy-two', 3: 'thousand'},
                      {'04irc/1': [2], '04H8U/1': [2], '04H8U/2': [2], '04VMs/1': [3]},
                      {'04irc/1': [3], '04H8U/1': [4], '04H8U/2': [5], '04VMs/1': [6]}),
 'lxx/swete/Num/31/33': ('Numbers 31:33',
                         {2: 'seventy-two', 3: 'thousand'},
                         {'3/1': [2], '4/1': [2], '5/1': [2], '6/1': [3]},
                         {'3/1': [3], '4/1': [4], '5/1': [5], '6/1': [6]}),
 'mt/wlc/Num/31/34': ('Numbers 31:34',
                      {2: 'sixty-one', 3: 'thousand'},
                      {'04ZwH/1': [2], '04LWa/1': [2], '04LWa/2': [2], '04B8h/1': [3]},
                      {'04ZwH/1': [3], '04LWa/1': [4], '04LWa/2': [5], '04B8h/1': [6]}),
 'lxx/swete/Num/31/34': ('Numbers 31:34',
                         {1: 'sixty-one', 2: 'thousand'},
                         {'2/1': [1], '3/1': [1], '4/1': [1], '5/1': [2]},
                         {'2/1': [2], '3/1': [3], '4/1': [4], '5/1': [5]}),
 'mt/wlc/Num/31/35': ('Numbers 31:35',
                      {16: 'thirty-two', 17: 'thousand'},
                      {'04E4D/1': [16], '0425D/1': [16], '0425D/2': [16], '04W8v/1': [17]},
                      {'04E4D/1': [18], '0425D/1': [19], '0425D/2': [20], '04W8v/1': [21]}),
 'lxx/swete/Num/31/35': ('Numbers 31:35',
                         {19: 'thirty-two', 20: 'thousand'},
                         {'15/1': [19], '16/1': [19], '17/1': [19], '18/1': [20]},
                         {'15/1': [20], '16/1': [21], '17/1': [22], '18/1': [23]}),
 'mt/wlc/Num/31/38': ('Numbers 31:38',
                      {5: 'thirty-six', 6: 'thousand'},
                      {'04YU3/1': [5], '04FWw/1': [5], '04FWw/2': [5], '04GqE/1': [6]},
                      {'04YU3/1': [4], '04FWw/1': [5], '04FWw/2': [6], '04GqE/1': [7]}),
 'lxx/swete/Num/31/38': ('Numbers 31:38',
                         {4: 'thirty-six', 5: 'thousand'},
                         {'3/1': [4], '4/1': [4], '5/1': [4], '6/1': [5]},
                         {'3/1': [3], '4/1': [4], '5/1': [5], '6/1': [6]}),
 'mt/wlc/Num/31/44': ('Numbers 31:44',
                      {2: 'thirty-six', 3: 'thousand'},
                      {'04MZP/1': [2], '04u1k/1': [2], '04u1k/2': [2], '04KYu/1': [3]},
                      {'04MZP/1': [3], '04u1k/1': [4], '04u1k/2': [5], '04KYu/1': [6]}),
 'lxx/swete/Num/31/44': ('Numbers 31:44',
                         {2: 'thirty-six', 3: 'thousand'},
                         {'3/1': [2], '4/1': [2], '5/1': [2], '6/1': [3]},
                         {'3/1': [3], '4/1': [4], '5/1': [5], '6/1': [6]}),
 'lxx/swete/Num/31/46': ('Numbers 31:46',
                         {2: 'sixteen', 3: 'thousand'},
                         {'4/1': [2], '5/1': [2], '6/1': [2], '7/1': [3]},
                         {'4/1': [5], '5/1': [6], '6/1': [7], '7/1': [8]}),
 'lxx/swete/Num/31/52': ('Numbers 31:52',
                         {16: 'sixteen', 17: 'thousand'},
                         {'11/1': [16], '12/1': [16], '13/1': [16], '14/1': [17]},
                         {'11/1': [16], '12/1': [17], '13/1': [18], '14/1': [19]}),
 'mt/wlc/1Chr/5/18': ('1 Chronicles 5:18',
                      {39: 'forty-four', 40: 'thousand'},
                      {'13AAU/1': [39], '13fKo/1': [39], '13fKo/2': [39], '13hrP/1': [40]},
                      {'13AAU/1': [28], '13fKo/1': [29], '13fKo/2': [30], '13hrP/1': [31]}),
 'lxx/swete/1Chr/5/18': ('1 Chronicles 5:18',
                         {37: 'forty-four', 38: 'thousand'},
                         {'23/1': [37], '24/1': [37], '25/1': [37], '26/1': [38]},
                         {'23/1': [27], '24/1': [28], '25/1': [29], '26/1': [30]}),
 'mt/wlc/1Chr/5/21': ('1 Chronicles 5:21',
                      {15: 'two', 16: 'hundred', 17: 'fifty', 18: 'thousand'},
                      {'13Csn/1': [15, 16], '13R9z/1': [], '13R9z/2': [17], '13tn3/1': [18]},
                      {'13Csn/1': [15, 16], '13R9z/1': [17], '13R9z/2': [18], '13tn3/1': [19]}),
 'mt/wlc/1Chr/7/2': ('1 Chronicles 7:2',
                     {42: 'twenty-two', 43: 'thousand'},
                     {'13pCR/1': [42], '137YV/1': [42], '137YV/2': [42], '13K4a/1': [43]},
                     {'13pCR/1': [41], '137YV/1': [42], '137YV/2': [43], '13K4a/1': [44]}),
 'lxx/swete/1Chr/7/2': ('1 Chronicles 7:2',
                        {42: 'twenty-two', 43: 'thousand'},
                        {'29/1': [42], '30/1': [42], '31/1': [42], '32/1': [43]},
                        {'29/1': [40], '30/1': [41], '31/1': [42], '32/1': [43]}),
 'mt/wlc/1Chr/7/4': ('1 Chronicles 7:4',
                     {22: 'thirty-six', 23: 'thousand'},
                     {'13WGp/1': [22], '13CRu/1': [22], '13CRu/2': [22], '13fwL/1': [23]},
                     {'13WGp/1': [21], '13CRu/1': [22], '13CRu/2': [23], '13fwL/1': [24]}),
 'lxx/swete/1Chr/7/4': ('1 Chronicles 7:4',
                        {28: 'thirty-six', 29: 'thousand'},
                        {'15/1': [28], '16/1': [28], '17/1': [28], '18/1': [29]},
                        {'15/1': [21], '16/1': [22], '17/1': [23], '18/1': [24]}),
 'mt/wlc/1Chr/7/5': ('1 Chronicles 7:5',
                     {15: 'eighty-seven', 16: 'thousand'},
                     {'13P1q/1': [15], '13LYS/1': [15], '13LYS/2': [15], '13SKN/1': [16]},
                     {'13P1q/1': [14], '13LYS/1': [15], '13LYS/2': [16], '13SKN/1': [17]}),
 'lxx/swete/1Chr/7/5': ('1 Chronicles 7:5',
                        {16: 'eighty-seven', 17: 'thousand'},
                        {'11/1': [16], '12/1': [16], '13/1': [16], '14/1': [17]},
                        {'11/1': [14], '12/1': [15], '13/1': [16], '14/1': [17]}),
 'mt/wlc/1Chr/7/7': ('1 Chronicles 7:7',
                     {31: 'twenty-two', 32: 'thousand'},
                     {'13UxB/1': [31], '13EQ6/1': [31], '13EQ6/2': [31], '13Hsg/1': [32]},
                     {'13UxB/1': [28], '13EQ6/1': [29], '13EQ6/2': [30], '13Hsg/1': [31]}),
 'lxx/swete/1Chr/7/7': ('1 Chronicles 7:7',
                        {31: 'twenty-two', 32: 'thousand'},
                        {'22/1': [31], '23/1': [31], '24/1': [31], '25/1': [32]},
                        {'22/1': [26], '23/1': [27], '24/1': [28], '25/1': [29]}),
 'lxx/swete/1Chr/7/11': ('1 Chronicles 7:11',
                         {17: 'seventeen', 18: 'thousand'},
                         {'10/1': [17], '11/1': [17], '12/1': [17], '13/1': [18]},
                         {'10/1': [13], '11/1': [14], '12/1': [15], '13/1': [16]}),
 'mt/wlc/1Chr/7/40': ('1 Chronicles 7:40',
                      {37: 'twenty-six', 38: 'thousand'},
                      {'13HnC/1': [37], '13y8y/1': [37], '13y8y/2': [37], '13b5P/1': [38]},
                      {'13HnC/1': [35], '13y8y/1': [36], '13y8y/2': [37], '13b5P/1': [38]}),
 'mt/wlc/1Chr/29/7': ('1 Chronicles 29:7',
                      {30: 'eighteen', 31: 'thousand'},
                      {'133vf/1': [30, 31], '13cC7/1': [30, 31], '13cC7/2': [30, 31], '13cM2/1': [30, 31]},
                      {'133vf/1': [27, 28], '13cC7/1': [29], '13cC7/2': [30], '13cM2/1': [31]}),
 'mt/wlc/Ezra/2/69': ('Ezra 2:69',
                      {14: 'sixty-one', 15: 'thousand'},
                      {'15Dwm/1': [14, 15], '1531Z/1': [14, 15], '15nRw/1': [14, 15], '15nRw/2': [14, 15]},
                      {'15Dwm/1': [15], '1531Z/1': [16, 17, 18], '15nRw/1': [19], '15nRw/2': [20]}),
 'lxx/swete/Ezra/2/69': ('Ezra 2:69',
                         {14: 'sixty-one', 15: 'thousand'},
                         {'13/1': [14, 15], '14/1': [14, 15], '15/1': [14, 15], '16/1': [14, 15]},
                         {'13/1': [17], '14/1': [18, 19], '15/1': [20], '16/1': [21]}),
 'mt/wlc/Ezek/4/5': ('Ezekiel 4:5',
                     {18: 'three', 19: 'hundred', 20: 'ninety'},
                     {'26GMz/1': [18], '26uCN/1': [19], '26Wmn/1': [], '26Wmn/2': [20]},
                     {'26GMz/1': [19], '26uCN/1': [20], '26Wmn/1': [21], '26Wmn/2': [22]}),
 'mt/wlc/Ezek/4/9': ('Ezekiel 4:9',
                     {48: 'three', 49: 'hundred', 50: 'ninety'},
                     {'26oYa/1': [48], '26L3V/1': [49], '26Nkc/1': [], '26Nkc/2': [50]},
                     {'26oYa/1': [53], '26L3V/1': [54], '26Nkc/1': [55], '26Nkc/2': [56]})}
RECIPROCAL_LINK_CASES={'mt/wlc/Gen/37/19': ('Genesis 37:19',
                      {4: 'to', 5: 'one', 6: 'another'},
                      {'01Poq/1': [5], '01ps4/1': [4], '01s1Y/1': [6], '01s1Y/2': [6]},
                      {'01Poq/1': [4], '01ps4/1': [5], '01s1Y/1': [6], '01s1Y/2': [7]}),
 'lxx/swete/Gen/37/19': ('Genesis 37:19',
                         {4: 'to', 5: 'one', 6: 'another'},
                         {'3/1': [5], '4/1': [4], '6/1': [6], '7/1': [6]},
                         {'3/1': [3], '4/1': [4], '6/1': [6], '7/1': [7]}),
 'mt/wlc/Gen/42/21': ('Genesis 42:21',
                      {4: 'to', 5: 'one', 6: 'another'},
                      {'01EX5/1': [5], '01zXL/1': [4], '01kUh/1': [6], '01kUh/2': [6]},
                      {'01EX5/1': [4], '01zXL/1': [5], '01kUh/1': [6], '01kUh/2': [7]}),
 'lxx/swete/Gen/42/21': ('Genesis 42:21',
                         {4: 'to', 5: 'one', 6: 'another'},
                         {'3/1': [5], '4/1': [4], '6/1': [6], '7/1': [6]},
                         {'3/1': [3], '4/1': [4], '6/1': [6], '7/1': [7]}),
 'mt/wlc/Exod/25/20': ('Exodus 25:20',
                       {23: 'toward', 24: 'one', 25: 'another'},
                       {'02ngQ/1': [24], '026FS/1': [23], '026U7/1': [25], '026U7/2': [25]},
                       {'02ngQ/1': [21], '026FS/1': [22], '026U7/1': [23], '026U7/2': [24]}),
 'mt/wlc/Exod/26/3': ('Exodus 26:3',
                      {7: 'to', 8: 'one', 9: 'another', 17: 'to', 18: 'one', 19: 'another'},
                      {'02v2Y/1': [8],
                       '02w1p/1': [7],
                       '02MPM/1': [9],
                       '02MPM/2': [9],
                       '02ttx/1': [18],
                       '02izd/1': [17],
                       '02GNT/1': [19],
                       '02GNT/2': [19]},
                      {'02v2Y/1': [7],
                       '02w1p/1': [8],
                       '02MPM/1': [9],
                       '02MPM/2': [10],
                       '02ttx/1': [15],
                       '02izd/1': [16],
                       '02GNT/1': [17],
                       '02GNT/2': [18]}),
 'mt/wlc/Gen/31/49': ('Genesis 31:49',
                      {25: 'from', 26: 'one', 27: 'another'},
                      {'01Zyo/1': [26], '01x1j/1': [25], '01x1j/2': [27], '01x1j/3': [27]},
                      {'01Zyo/1': [20], '01x1j/1': [21], '01x1j/2': [22], '01x1j/3': [23]}),
 'mt/wlc/Gen/42/28': ('Genesis 42:28',
                      {33: 'to', 34: 'one', 35: 'another'},
                      {'01d6M/1': [34], '013bX/1': [33], '0123Z/1': [35], '0123Z/2': [35]},
                      {'01d6M/1': [25], '013bX/1': [26], '0123Z/1': [27], '0123Z/2': [28]}),
 'mt/wlc/Exod/26/5': ('Exodus 26:5',
                      {33: 'with', 34: 'one', 35: 'another'},
                      {'02g1S/1': [34], '027SA/1': [33], '022Q5/1': [35], '022Q5/2': [35]},
                      {'02g1S/1': [32], '027SA/1': [33], '022Q5/1': [34], '022Q5/2': [35]}),
 'mt/wlc/Exod/26/6': ('Exodus 26:6',
                      {14: 'to', 15: 'one', 16: 'another'},
                      {'02h9C/1': [15], '02GDr/1': [14], '02vF8/1': [16], '02vF8/2': [16]},
                      {'02h9C/1': [15], '02GDr/1': [16], '02vF8/1': [17], '02vF8/2': [18]}),
 'mt/wlc/Exod/26/17': ('Exodus 26:17',
                       {10: 'to', 11: 'one', 12: 'another'},
                       {'029MF/1': [11], '02WTP/1': [10], '02Fx8/1': [12], '02Fx8/2': [12]},
                       {'029MF/1': [11], '02WTP/1': [12], '02Fx8/1': [13], '02Fx8/2': [14]}),
 'mt/wlc/Lev/26/37': ('Leviticus 26:37',
                      {5: 'over', 6: 'one', 7: 'another'},
                      {'03355/1': [6], '03Qq1/1': [5], '03Qq1/2': [7], '03Qq1/3': [7]},
                      {'03355/1': [5], '03Qq1/1': [6], '03Qq1/2': [7], '03Qq1/3': [8]}),
 'mt/wlc/Num/14/4': ('Numbers 14:4',
                     {4: 'to', 5: 'one', 6: 'another'},
                     {'04Ubd/1': [5], '04oqY/1': [4], '04HYy/1': [6], '04HYy/2': [6]},
                     {'04Ubd/1': [4], '04oqY/1': [5], '04HYy/1': [6], '04HYy/2': [7]}),
 'mt/wlc/2Kgs/7/3': ('2 Kings 7:3',
                     {18: 'to', 19: 'one', 20: 'another'},
                     {'12u1F/1': [19], '12agt/1': [18], '12csz/1': [20], '12csz/2': [20]},
                     {'12u1F/1': [15, 16], '12agt/1': [17], '12csz/1': [18, 19], '12csz/2': [20]}),
 'mt/wlc/2Kgs/7/6': ('2 Kings 7:6',
                     {31: 'to', 32: 'one', 33: 'another'},
                     {'12zHR/1': [32], '12tip/1': [31], '12KkZ/1': [33], '12KkZ/2': [33]},
                     {'12zHR/1': [26, 27], '12tip/1': [28], '12KkZ/1': [29, 30], '12KkZ/2': [31]}),
 'mt/wlc/2Kgs/7/9': ('2 Kings 7:9',
                     {4: 'to', 5: 'one', 6: 'another'},
                     {'12VM7/1': [5], '12MLL/1': [4], '124Gd/1': [6], '124Gd/2': [6]},
                     {'12VM7/1': [4, 5], '12MLL/1': [6], '124Gd/1': [7, 8], '124Gd/2': [9]}),
 'mt/wlc/Ezek/3/13': ('Ezekiel 3:13',
                      {11: 'touching', 12: 'one', 13: 'another'},
                      {'26s3h/1': [12, 13],
                       '26ymv/1': [12, 13],
                       '2662T/1': [12, 13],
                       '2662T/2': [12, 13],
                       '26x5W/1': [11]},
                      {'26s3h/1': [10], '26ymv/1': [11], '2662T/1': [12, 13], '2662T/2': [14], '26x5W/1': [9]})}
DURATION_LINK_CASES={'mt/wlc/Exod/16/21': ('Exodus 16:21',
                       {5: 'morning', 6: 'by', 7: 'morning'},
                       {'02Ddt/1': [5, 6, 7], '02Ddt/2': [5, 6, 7], '02xK2/1': [5, 6, 7], '02xK2/2': [5, 6, 7]},
                       {'02Ddt/1': [5, 6], '02Ddt/2': [7], '02xK2/1': [8, 9], '02xK2/2': [10]}),
 'mt/wlc/Exod/30/7': ('Exodus 30:7',
                      {9: 'every', 10: 'morning'},
                      {'02Kqe/1': [9, 10], '02Kqe/2': [9, 10], '02TpL/1': [9, 10], '02TpL/2': [9, 10]},
                      {'02Kqe/1': [10, 11], '02Kqe/2': [12], '02TpL/1': [13, 14], '02TpL/2': [15]}),
 'mt/wlc/Ps/45/18': ('Psalms 45:18',
                     {20: 'forever', 21: 'and', 22: 'ever'},
                     {'1945R/1': [20], '1945R/2': [20], '19SEN/1': [21], '19SEN/2': [22]},
                     {'1945R/1': [24], '1945R/2': [25, 26], '19SEN/1': [27], '19SEN/2': [28]}),
 'mt/wlc/Ps/111/8': ('Psalms 111:8',
                     {2: 'forever', 3: 'and', 4: 'ever'},
                     {'19KCZ/1': [2, 3, 4], '19KCZ/2': [2, 3, 4], '19Rdk/1': [2, 3, 4], '19Rdk/2': [2, 3, 4]},
                     {'19KCZ/1': [2], '19KCZ/2': [3], '19Rdk/1': [4], '19Rdk/2': [5]}),
 'lxx/swete/Ps/110/8': ('Psalms 110:8',
                        {2: 'forever', 3: 'and', 4: 'ever'},
                        {'2/1': [2, 3, 4], '3/1': [2, 3, 4], '4/1': [2, 3, 4], '5/1': [2, 3, 4], '6/1': [2, 3, 4]},
                        {'2/1': [2], '3/1': [3], '4/1': [4], '5/1': [5, 6], '6/1': [7]}),
 'lxx/swete/Mic/4/7': ('Micah 4:7',
                       {34: 'and', 35: 'forever'},
                       {'24/1': [34, 35], '25/1': [34, 35], '26/1': [34, 35], '27/1': [34, 35]},
                       {'24/1': [33, 34, 35], '25/1': [36], '26/1': [37], '27/1': [38]})}
SCOPED_ARTICLES_AND_DATIVE_CASES={'mt/wlc/Josh/14/14': ('Joshua 14:14',
                       {3: 'became', 4: 'an', 5: 'inheritance', 6: 'for', 7: 'Caleb'},
                       {'06SEN/1': [], '0667g/1': [6], '063Mm/1': [3], '06SEN/2': [5], '0667g/2': [7]},
                       {'06SEN/1': [14], '0667g/1': [7], '063Mm/1': [5], '06SEN/2': [15], '0667g/2': [8]}),
 'lxx/swete/Prov/18/6': ('Proverbs 18:6',
                         {12: 'his', 13: 'brazen', 14: 'mouth'},
                         {'7/1': [], '11/1': [], '12/1': [13], '10/1': [12], '9/1': [14]},
                         {'7/1': [9], '11/1': [13], '12/1': [14], '10/1': [12], '9/1': [11]}),
 'lxx/swete/Isa/3/24': ('Isaiah 3:24',
                        {28: 'the', 29: 'golden', 30: 'ornament', 46: 'the', 47: 'purple-centered', 48: 'tunic'},
                        {'18/1': [],
                         '30/1': [],
                         '14/1': [28],
                         '19/1': [29],
                         '28/1': [46],
                         '15/1': [30],
                         '31/1': [47],
                         '29/1': [48]},
                        {'18/1': [31, 32],
                         '30/1': [48],
                         '14/1': [26],
                         '19/1': [33],
                         '28/1': [46],
                         '15/1': [27],
                         '31/1': [49],
                         '29/1': [47]})}
ARTICLE_SCOPE_RESOLUTION_CASES={'mt/wlc/Lev/24/22': ('Leviticus 24:22',
                      {12: 'the',
                       13: 'same',
                       14: 'for',
                       15: 'the',
                       16: 'sojourner',
                       17: 'and',
                       18: 'the',
                       19: 'native'},
                      {'03VnZ/1': [12, 13, 14, 15], '03mHA/1': [12, 13, 14, 18], '03VnZ/2': [16], '03mHA/2': [19]},
                      {'03VnZ/1': [8, 9], '03mHA/1': [11, 12], '03VnZ/2': [10], '03mHA/2': [13]}),
 'lxx/swete/Neh/13/25': ('Nehemiah 13:25',
                         {27: 'by', 28: 'the', 29: 'court', 30: 'of', 31: 'the', 32: 'guard'},
                         {'20/1': [27], '21/1': [28], '22/1': [29], '23/1': [30, 31], '24/1': [32]},
                         {'20/1': [23, 24], '21/1': [25, 26], '22/1': [27], '23/1': [28, 29], '24/1': [30]}),
 'mt/wlc/Neh/7/72': ('Nehemiah 7:72',
                     {31: 'the', 32: 'seventh', 33: 'month'},
                     {'16EPL/1': [], '16frz/1': [31], '16EPL/2': [32], '16frz/2': [33]},
                     {'16EPL/1': [35], '16frz/1': [33], '16EPL/2': [36], '16frz/2': [34]}),
 'lxx/swete/Esth/1/20': ('Esther 1:20',
                         {3: 'the', 4: 'law', 5: 'from', 6: 'the', 7: 'king'},
                         {'5/1': [], '6/1': [5], '7/1': [6], '3/1': [3], '4/1': [4], '8/1': [7]},
                         {'5/1': [7, 8], '6/1': [9], '7/1': [10], '3/1': [5], '4/1': [6], '8/1': [11]})}
SCOPED_ARTICLES_AND_DATIVE_CASES.update(ARTICLE_SCOPE_RESOLUTION_CASES)
SWETE_PS_COORDINATION_CASES={'lxx/swete/Ps/140/5': ('Psalms 140:5',
                        {9: 'and',
                         23: 'my',
                         24: 'head',
                         27: 'again',
                         28: 'and',
                         29: 'again',
                         30: 'my',
                         31: 'prayer',
                         34: 'their',
                         35: 'good',
                         36: 'pleasures'},
                        {'14/1': [],
                         '21/1': [],
                         '25/1': [],
                         '18/1': [27],
                         '19/1': [28],
                         '20/1': [29],
                         '16/1': [23],
                         '23/1': [30],
                         '27/1': [34],
                         '6/1': [9],
                         '15/1': [24],
                         '22/1': [31],
                         '26/1': [35, 36]},
                        {'14/1': [24],
                         '21/1': [31],
                         '25/1': [35],
                         '18/1': [28],
                         '19/1': [29],
                         '20/1': [30],
                         '16/1': [26],
                         '23/1': [33],
                         '27/1': [38],
                         '6/1': [10],
                         '15/1': [25],
                         '22/1': [32],
                         '26/1': [36, 37]})}
SCOPED_ARTICLES_AND_DATIVE_CASES.update(SWETE_PS_COORDINATION_CASES)
SWETE_PS_POSSESSIVE_CASES={'lxx/swete/Ps/5/10': ('Psalms 5:10',
                       {7: 'their',
                        8: 'mouth',
                        10: 'their',
                        11: 'heart',
                        15: 'Their',
                        16: 'throat',
                        25: 'with',
                        26: 'their',
                        27: 'tongues'},
                       {'5/1': [],
                        '7/1': [7],
                        '6/1': [8],
                        '9/1': [],
                        '11/1': [10],
                        '10/1': [11],
                        '15/1': [],
                        '17/1': [15],
                        '16/1': [16],
                        '18/1': [25],
                        '20/1': [26],
                        '19/1': [27]},
                       {'5/1': [6],
                        '7/1': [8],
                        '6/1': [7],
                        '9/1': [10],
                        '11/1': [12],
                        '10/1': [11],
                        '15/1': [17],
                        '17/1': [19],
                        '16/1': [18],
                        '18/1': [20, 21],
                        '20/1': [23],
                        '19/1': [22]}),
 'lxx/swete/Ps/7/6': ('Psalms 7:6',
                      {6: 'my', 7: 'soul', 18: 'my', 19: 'life', 29: 'my', 30: 'glory', 3: 'the', 4: 'enemy'},
                      {'5/1': [],
                       '7/1': [6],
                       '6/1': [7],
                       '14/1': [],
                       '16/1': [18],
                       '15/1': [19],
                       '18/1': [],
                       '20/1': [29],
                       '19/1': [30],
                       '3/1': [3],
                       '4/1': [4]},
                      {'5/1': [7],
                       '7/1': [9],
                       '6/1': [8],
                       '14/1': [20],
                       '16/1': [22],
                       '15/1': [21],
                       '18/1': [24],
                       '20/1': [26],
                       '19/1': [25],
                       '3/1': [5],
                       '4/1': [6]}),
 'lxx/swete/Ps/8/2': ('Psalms 8:2',
                      {3: 'our',
                       4: 'Lord',
                       9: 'your',
                       10: 'name',
                       17: 'your',
                       18: 'majesty',
                       1: 'Lord',
                       13: 'the',
                       14: 'earth',
                       23: 'the',
                       24: 'heavens'},
                      {'2/1': [],
                       '4/1': [3],
                       '3/1': [4],
                       '7/1': [],
                       '9/1': [9],
                       '8/1': [10],
                       '16/1': [],
                       '18/1': [17],
                       '17/1': [18],
                       '1/1': [1],
                       '12/1': [13],
                       '13/1': [14],
                       '20/1': [23],
                       '21/1': [24]},
                      {'2/1': [2],
                       '4/1': [4],
                       '3/1': [3],
                       '7/1': [7],
                       '9/1': [9],
                       '8/1': [8],
                       '16/1': [17],
                       '18/1': [19],
                       '17/1': [18],
                       '1/1': [1],
                       '12/1': [12],
                       '13/1': [13],
                       '20/1': [22],
                       '21/1': [23]}),
 'lxx/swete/Ps/9/26': ('Psalms 9:26',
                       {1: 'His',
                        2: 'ways',
                        9: 'your',
                        10: 'judgments',
                        22: 'his',
                        23: 'enemies',
                        16: 'presence',
                        15: 'his'},
                       {'2/1': [],
                        '4/1': [1],
                        '3/1': [2],
                        '9/1': [],
                        '11/1': [9],
                        '10/1': [10],
                        '16/1': [],
                        '18/1': [22],
                        '17/1': [23],
                        '13/1': [16],
                        '14/1': [15]},
                       {'2/1': [3],
                        '4/1': [5],
                        '3/1': [4],
                        '9/1': [12],
                        '11/1': [14],
                        '10/1': [13],
                        '16/1': [19],
                        '18/1': [21],
                        '17/1': [20],
                        '13/1': [16],
                        '14/1': [17]}),
 'lxx/swete/Ps/10/4': ('Psalms 10:4',
                       {12: 'his',
                        13: 'throne',
                        18: 'His',
                        19: 'eyes',
                        25: 'his',
                        26: 'eyelids',
                        22: 'the',
                        23: 'poor',
                        28: 'the',
                        29: 'sons'},
                       {'9/1': [],
                        '11/1': [12],
                        '10/1': [13],
                        '12/1': [],
                        '14/1': [18],
                        '13/1': [19],
                        '19/1': [],
                        '21/1': [25],
                        '20/1': [26],
                        '16/1': [22],
                        '17/1': [23],
                        '23/1': [28],
                        '24/1': [29]},
                       {'9/1': [10],
                        '11/1': [12],
                        '10/1': [11],
                        '12/1': [13],
                        '14/1': [15],
                        '13/1': [14],
                        '19/1': [20],
                        '21/1': [22],
                        '20/1': [21],
                        '16/1': [17],
                        '17/1': [18],
                        '23/1': [24],
                        '24/1': [25]}),
 'lxx/swete/Ps/12/6': ('Psalms 12:6',
                       {6: 'your',
                        7: 'mercy',
                        9: 'my',
                        10: 'heart',
                        14: 'your',
                        15: 'deliverance',
                        20: 'to',
                        21: 'the',
                        22: 'Lord',
                        24: 'who',
                        25: 'has',
                        26: 'done',
                        27: 'good',
                        28: 'to',
                        36: 'to',
                        37: 'the',
                        38: 'name',
                        39: 'of',
                        40: 'the',
                        41: 'Lord',
                        43: 'the',
                        44: 'Most',
                        45: 'High'},
                       {'4/1': [],
                        '6/1': [6],
                        '5/1': [7],
                        '9/1': [],
                        '11/1': [9],
                        '10/1': [10],
                        '13/1': [],
                        '15/1': [14],
                        '14/1': [15],
                        '17/1': [20, 21],
                        '18/1': [22],
                        '19/1': [24, 25, 26, 27, 28],
                        '20/1': [24, 25, 26, 27, 28],
                        '24/1': [36, 37],
                        '25/1': [38],
                        '26/1': [39, 40, 41],
                        '27/1': [43],
                        '28/1': [44, 45]},
                       {'4/1': [4],
                        '6/1': [6],
                        '5/1': [5],
                        '9/1': [12],
                        '11/1': [14],
                        '10/1': [13],
                        '13/1': [16],
                        '15/1': [18],
                        '14/1': [17],
                        '17/1': [22, 23],
                        '18/1': [24],
                        '19/1': [25, 26],
                        '20/1': [27, 28, 29, 30],
                        '24/1': [37, 38],
                        '25/1': [39],
                        '26/1': [40, 41, 42],
                        '27/1': [43],
                        '28/1': [44, 45]})}
SCOPED_ARTICLES_AND_DATIVE_CASES.update(SWETE_PS_POSSESSIVE_CASES)
SWETE_PS_POSSESSIVE_SECOND_CASES={'lxx/swete/Ps/13/3': ('Psalms 13:3',
                       {22: 'Their',
                        23: 'throat',
                        32: 'with',
                        33: 'their',
                        34: 'tongues',
                        41: 'their',
                        42: 'lips',
                        54: 'Their',
                        55: 'feet',
                        68: 'their',
                        69: 'ways',
                        88: 'their',
                        89: 'eyes',
                        40: 'under',
                        44: 'Their',
                        45: 'mouth',
                        67: 'in',
                        87: 'before'},
                       {'15/1': [],
                        '17/1': [22],
                        '16/1': [23],
                        '18/1': [32],
                        '20/1': [33],
                        '19/1': [34],
                        '25/1': [],
                        '27/1': [41],
                        '26/1': [42],
                        '36/1': [],
                        '38/1': [54],
                        '37/1': [55],
                        '45/1': [],
                        '47/1': [68],
                        '46/1': [69],
                        '58/1': [],
                        '60/1': [88],
                        '59/1': [89],
                        '24/1': [40],
                        '28/1': [44],
                        '29/1': [44],
                        '30/1': [45],
                        '44/1': [67],
                        '57/1': [87]},
                       {'15/1': [23],
                        '17/1': [25],
                        '16/1': [24],
                        '18/1': [26, 27],
                        '20/1': [29],
                        '19/1': [28],
                        '25/1': [37],
                        '27/1': [39],
                        '26/1': [38],
                        '36/1': [51],
                        '38/1': [53],
                        '37/1': [52],
                        '45/1': [62],
                        '47/1': [64],
                        '46/1': [63],
                        '58/1': [80],
                        '60/1': [82],
                        '59/1': [81],
                        '24/1': [36],
                        '28/1': [40],
                        '29/1': [41],
                        '30/1': [42],
                        '44/1': [61],
                        '57/1': [79]}),
 'lxx/swete/Ps/15/4': ('Psalms 15:4',
                       {1: 'Their',
                        2: 'weaknesses',
                        17: 'their',
                        18: 'gatherings',
                        26: 'their',
                        27: 'names',
                        30: 'with',
                        32: 'lips',
                        31: 'my'},
                       {'2/1': [],
                        '4/1': [1],
                        '3/1': [2],
                        '11/1': [],
                        '13/1': [17],
                        '12/1': [18],
                        '19/1': [],
                        '21/1': [26],
                        '20/1': [27],
                        '22/1': [30],
                        '23/1': [32],
                        '24/1': [31]},
                       {'2/1': [3],
                        '4/1': [5],
                        '3/1': [4],
                        '11/1': [16],
                        '13/1': [18],
                        '12/1': [17],
                        '19/1': [26],
                        '21/1': [28],
                        '20/1': [27],
                        '22/1': [29],
                        '23/1': [30],
                        '24/1': [31]}),
 'lxx/swete/Ps/15/9': ('Psalms 15:9',
                       {2: 'my',
                        3: 'heart',
                        7: 'my',
                        8: 'tongue',
                        12: 'my',
                        13: 'flesh',
                        6: 'and',
                        16: 'in',
                        17: 'hope'},
                       {'4/1': [],
                        '6/1': [2],
                        '5/1': [3],
                        '9/1': [],
                        '11/1': [7],
                        '10/1': [8],
                        '15/1': [],
                        '17/1': [12],
                        '16/1': [13],
                        '7/1': [6],
                        '19/1': [16],
                        '20/1': [17]},
                       {'4/1': [5],
                        '6/1': [7],
                        '5/1': [6],
                        '9/1': [10],
                        '11/1': [12],
                        '10/1': [11],
                        '15/1': [16],
                        '17/1': [18],
                        '16/1': [17],
                        '7/1': [8],
                        '19/1': [21],
                        '20/1': [22]}),
 'lxx/swete/Ps/16/5': ('Psalms 16:5',
                       {3: 'my',
                        4: 'steps',
                        6: 'your',
                        7: 'tracks',
                        11: 'my',
                        12: 'steps',
                        5: 'in',
                        9: 'so',
                        10: 'that',
                        14: 'not'},
                       {'2/1': [],
                        '4/1': [3],
                        '3/1': [4],
                        '6/1': [],
                        '8/1': [6],
                        '7/1': [7],
                        '12/1': [],
                        '14/1': [11],
                        '13/1': [12],
                        '5/1': [5],
                        '9/1': [9, 10],
                        '10/1': [14]},
                       {'2/1': [3],
                        '4/1': [5],
                        '3/1': [4],
                        '6/1': [7],
                        '8/1': [9],
                        '7/1': [8],
                        '12/1': [16],
                        '14/1': [18],
                        '13/1': [17],
                        '5/1': [6],
                        '9/1': [10, 11],
                        '10/1': [12]}),
 'lxx/swete/Ps/17/7': ('Psalms 17:7',
                       {15: 'my',
                        16: 'God',
                        31: 'my',
                        32: 'cry',
                        38: 'his',
                        39: 'ears',
                        10: 'the',
                        11: 'Lord',
                        26: 'his',
                        24: 'voice',
                        23: 'my',
                        33: 'before',
                        34: 'him'},
                       {'11/1': [],
                        '13/1': [15],
                        '12/1': [16],
                        '23/1': [],
                        '25/1': [31],
                        '24/1': [32],
                        '30/1': [],
                        '32/1': [38],
                        '31/1': [39],
                        '7/1': [10],
                        '8/1': [11],
                        '19/1': [26],
                        '20/1': [24],
                        '21/1': [23],
                        '26/1': [33],
                        '27/1': [34]},
                       {'11/1': [14],
                        '13/1': [16],
                        '12/1': [15],
                        '23/1': [29],
                        '25/1': [31],
                        '24/1': [30],
                        '30/1': [37],
                        '32/1': [39],
                        '31/1': [38],
                        '7/1': [10],
                        '8/1': [11],
                        '19/1': [25],
                        '20/1': [26],
                        '21/1': [27],
                        '26/1': [32],
                        '27/1': [33]}),
 'lxx/swete/Ps/17/36': ('Psalms 17:36',
                        {22: 'your',
                         23: 'instruction',
                         31: 'your',
                         32: 'instruction',
                         13: 'your',
                         14: 'right',
                         15: 'hand',
                         33: 'itself'},
                        {'14/1': [],
                         '16/1': [22],
                         '15/1': [23],
                         '22/1': [],
                         '24/1': [31],
                         '23/1': [32],
                         '8/1': [13],
                         '9/1': [14, 15],
                         '10/1': [13],
                         '25/1': [33]},
                        {'14/1': [20],
                         '16/1': [22],
                         '15/1': [21],
                         '22/1': [28],
                         '24/1': [30],
                         '23/1': [29],
                         '8/1': [11],
                         '9/1': [12, 13],
                         '10/1': [14],
                         '25/1': [31]})}
SCOPED_ARTICLES_AND_DATIVE_CASES.update(SWETE_PS_POSSESSIVE_SECOND_CASES)
SWETE_PS_POSSESSIVE_THIRD_CASES={'lxx/swete/Ps/20/9': ('Psalms 20:9',
                       {2: 'your', 3: 'hand', 8: 'your', 9: 'enemies', 12: 'your', 13: 'right', 14: 'hand'},
                       {'2/1': [],
                        '4/1': [2],
                        '3/1': [3],
                        '6/1': [8],
                        '7/1': [9],
                        '8/1': [8],
                        '9/1': [12],
                        '10/1': [13, 14],
                        '11/1': [12]},
                       {'2/1': [5],
                        '4/1': [7],
                        '3/1': [6],
                        '6/1': [10],
                        '7/1': [11],
                        '8/1': [12],
                        '9/1': [13],
                        '10/1': [14, 15],
                        '11/1': [16]}),
 'lxx/swete/Ps/24/13': ('Psalms 24:13',
                        {1: 'His', 2: 'soul', 10: 'his', 11: 'seed', 42: 'his', 43: 'covenant'},
                        {'1/1': [],
                         '3/1': [1],
                         '2/1': [2],
                         '8/1': [],
                         '10/1': [10],
                         '9/1': [11],
                         '26/1': [],
                         '28/1': [42],
                         '27/1': [43]},
                        {'1/1': [1],
                         '3/1': [3],
                         '2/1': [2],
                         '8/1': [10],
                         '10/1': [12],
                         '9/1': [11],
                         '26/1': [34],
                         '28/1': [36],
                         '27/1': [35]}),
 'lxx/swete/Ps/24/18': ('Psalms 24:18',
                        {2: 'my', 3: 'humiliation', 5: 'my', 6: 'toil', 10: 'my', 11: 'sins'},
                        {'2/1': [],
                         '4/1': [2],
                         '3/1': [3],
                         '6/1': [],
                         '8/1': [5],
                         '7/1': [6],
                         '12/1': [],
                         '14/1': [10],
                         '13/1': [11]},
                        {'2/1': [2],
                         '4/1': [4],
                         '3/1': [3],
                         '6/1': [6],
                         '8/1': [8],
                         '7/1': [7],
                         '12/1': [12],
                         '14/1': [14],
                         '13/1': [13]}),
 'lxx/swete/Ps/25/3': ('Psalms 25:3',
                       {2: 'your', 3: 'mercy', 6: 'my', 7: 'eyes', 14: 'your', 15: 'truth'},
                       {'2/1': [],
                        '4/1': [2],
                        '3/1': [3],
                        '6/1': [],
                        '8/1': [6],
                        '7/1': [7],
                        '13/1': [],
                        '15/1': [14],
                        '14/1': [15]},
                       {'2/1': [2],
                        '4/1': [4],
                        '3/1': [3],
                        '6/1': [6],
                        '8/1': [8],
                        '7/1': [7],
                        '13/1': [14],
                        '15/1': [16],
                        '14/1': [15]}),
 'lxx/swete/Ps/26/8': ('Psalms 26:8',
                       {3: 'my', 4: 'heart', 11: 'your', 12: 'face', 15: 'Your', 16: 'face'},
                       {'3/1': [],
                        '5/1': [3],
                        '4/1': [4],
                        '7/1': [],
                        '9/1': [11],
                        '8/1': [12],
                        '10/1': [],
                        '12/1': [15],
                        '11/1': [16]},
                       {'3/1': [4],
                        '5/1': [6],
                        '4/1': [5],
                        '7/1': [10],
                        '9/1': [12],
                        '8/1': [11],
                        '10/1': [13],
                        '12/1': [15],
                        '11/1': [14]}),
 'lxx/swete/Ps/26/9': ('Psalms 26:9',
                       {5: 'your', 6: 'face', 17: 'your', 18: 'servant', 36: 'my', 37: 'savior'},
                       {'3/1': [],
                        '5/1': [5],
                        '4/1': [6],
                        '13/1': [],
                        '15/1': [17],
                        '14/1': [18],
                        '28/1': [],
                        '30/1': [36],
                        '29/1': [37]},
                       {'3/1': [5],
                        '5/1': [7],
                        '4/1': [6],
                        '13/1': [17],
                        '15/1': [19],
                        '14/1': [18],
                        '28/1': [34],
                        '30/1': [36],
                        '29/1': [35]}),
 'lxx/swete/Ps/27/3': ('Psalms 27:3',
                       {4: 'my', 5: 'soul', 32: 'their', 33: 'hearts', 24: 'their', 25: 'neighbors'},
                       {'5/1': [],
                        '7/1': [4],
                        '6/1': [5],
                        '25/1': [],
                        '27/1': [32],
                        '26/1': [33],
                        '19/1': [24],
                        '20/1': [25],
                        '21/1': [24]},
                       {'5/1': [7],
                        '7/1': [9],
                        '6/1': [8],
                        '25/1': [33],
                        '27/1': [35],
                        '26/1': [34],
                        '19/1': [26],
                        '20/1': [27],
                        '21/1': [28]}),
 'lxx/swete/Ps/30/8': ('Psalms 30:8',
                       {9: 'your', 10: 'mercy', 16: 'my', 17: 'humiliation', 21: 'my', 22: 'soul'},
                       {'5/1': [],
                        '7/1': [9],
                        '6/1': [10],
                        '10/1': [],
                        '12/1': [16],
                        '11/1': [17],
                        '17/1': [],
                        '19/1': [21],
                        '18/1': [22]},
                       {'5/1': [9],
                        '7/1': [11],
                        '6/1': [10],
                        '10/1': [16],
                        '12/1': [18],
                        '11/1': [17],
                        '17/1': [24],
                        '19/1': [26],
                        '18/1': [25]}),
 'lxx/swete/Ps/30/10': ('Psalms 30:10',
                        {13: 'My', 14: 'eye', 20: 'my', 21: 'soul', 23: 'my', 24: 'belly'},
                        {'9/1': [],
                         '11/1': [13],
                         '10/1': [14],
                         '12/1': [],
                         '14/1': [20],
                         '13/1': [21],
                         '16/1': [],
                         '18/1': [23],
                         '17/1': [24]},
                        {'9/1': [14],
                         '11/1': [16],
                         '10/1': [15],
                         '12/1': [17],
                         '14/1': [19],
                         '13/1': [18],
                         '16/1': [21],
                         '18/1': [23],
                         '17/1': [22]}),
 'lxx/swete/Ps/30/11': ('Psalms 30:11',
                        {2: 'my',
                         3: 'life',
                         9: 'my',
                         10: 'years',
                         14: 'my',
                         15: 'strength',
                         22: 'my',
                         23: 'bones'},
                        {'5/1': [],
                         '7/1': [2],
                         '6/1': [3],
                         '9/1': [],
                         '11/1': [9],
                         '10/1': [10],
                         '17/1': [],
                         '19/1': [14],
                         '18/1': [15],
                         '21/1': [],
                         '23/1': [22],
                         '22/1': [23]},
                        {'5/1': [5],
                         '7/1': [7],
                         '6/1': [6],
                         '9/1': [9],
                         '11/1': [11],
                         '10/1': [10],
                         '17/1': [18],
                         '19/1': [20],
                         '18/1': [19],
                         '21/1': [22],
                         '23/1': [24],
                         '22/1': [23]}),
 'lxx/swete/Ps/30/17': ('Psalms 30:17',
                        {2: 'your', 3: 'face', 6: 'your', 7: 'servant', 12: 'your', 13: 'mercy'},
                        {'2/1': [],
                         '4/1': [2],
                         '3/1': [3],
                         '6/1': [],
                         '8/1': [6],
                         '7/1': [7],
                         '12/1': [],
                         '14/1': [12],
                         '13/1': [13]},
                        {'2/1': [2],
                         '4/1': [4],
                         '3/1': [3],
                         '6/1': [6],
                         '8/1': [8],
                         '7/1': [7],
                         '12/1': [12],
                         '14/1': [14],
                         '13/1': [13]}),
 'lxx/swete/Ps/31/5': ('Psalms 31:5',
                       {4: 'my', 5: 'sin', 12: 'my', 13: 'lawlessness', 22: 'my', 23: 'sin'},
                       {'1/1': [],
                        '3/1': [4],
                        '2/1': [5],
                        '6/1': [],
                        '8/1': [12],
                        '7/1': [13],
                        '15/1': [],
                        '17/1': [22],
                        '16/1': [23]},
                       {'1/1': [1],
                        '3/1': [3],
                        '2/1': [2],
                        '6/1': [8],
                        '8/1': [10],
                        '7/1': [9],
                        '15/1': [22],
                        '17/1': [24],
                        '16/1': [23]})}
SCOPED_ARTICLES_AND_DATIVE_CASES.update(SWETE_PS_POSSESSIVE_THIRD_CASES)
SWETE_PS_POSSESSIVE_FOURTH_CASES={'lxx/swete/Ps/34/23': ('Psalms 34:23',
                        {12: 'my', 13: 'God', 15: 'my', 16: 'Lord', 19: 'my', 20: 'case'},
                        {'8/1': [],
                         '10/1': [12],
                         '9/1': [13],
                         '12/1': [],
                         '14/1': [15],
                         '13/1': [16],
                         '16/1': [],
                         '18/1': [19],
                         '17/1': [20]},
                        {'8/1': [10],
                         '10/1': [12],
                         '9/1': [11],
                         '12/1': [14],
                         '14/1': [16],
                         '13/1': [15],
                         '16/1': [18],
                         '18/1': [20],
                         '17/1': [19]}),
 'lxx/swete/Ps/34/28': ('Psalms 34:28',
                        {2: 'my', 3: 'tongue', 7: 'your', 8: 'righteousness', 13: 'your', 14: 'praise'},
                        {'2/1': [],
                         '4/1': [2],
                         '3/1': [3],
                         '6/1': [],
                         '8/1': [7],
                         '7/1': [8],
                         '12/1': [],
                         '14/1': [13],
                         '13/1': [14]},
                        {'2/1': [2],
                         '4/1': [4],
                         '3/1': [3],
                         '6/1': [7],
                         '8/1': [9],
                         '7/1': [8],
                         '12/1': [13],
                         '14/1': [15],
                         '13/1': [14]}),
 'lxx/swete/Ps/38/13': ('Psalms 38:13',
                        {3: 'my', 4: 'prayer', 6: 'my', 7: 'plea', 37: 'my', 38: 'fathers'},
                        {'2/1': [],
                         '4/1': [3],
                         '3/1': [4],
                         '6/1': [],
                         '8/1': [6],
                         '7/1': [7],
                         '26/1': [],
                         '28/1': [37],
                         '27/1': [38]},
                        {'2/1': [3],
                         '4/1': [5],
                         '3/1': [4],
                         '6/1': [7],
                         '8/1': [9],
                         '7/1': [8],
                         '26/1': [36],
                         '28/1': [38],
                         '27/1': [37]}),
 'lxx/swete/Ps/39/9': ('Psalms 39:9',
                       {5: 'your', 6: 'will', 8: 'my', 9: 'God', 12: 'your', 13: 'law'},
                       {'3/1': [],
                        '5/1': [5],
                        '4/1': [6],
                        '6/1': [],
                        '8/1': [8],
                        '7/1': [9],
                        '11/1': [],
                        '13/1': [12],
                        '12/1': [13]},
                       {'3/1': [5],
                        '5/1': [7],
                        '4/1': [6],
                        '6/1': [8],
                        '8/1': [10],
                        '7/1': [9],
                        '11/1': [14],
                        '13/1': [16],
                        '12/1': [15]}),
 'lxx/swete/Ps/39/11': ('Psalms 39:11',
                        {5: 'my',
                         6: 'righteousness',
                         8: 'my',
                         9: 'heart',
                         14: 'your',
                         15: 'truth',
                         24: 'your',
                         25: 'mercy',
                         27: 'your',
                         28: 'truth'},
                        {'1/1': [],
                         '3/1': [5],
                         '2/1': [6],
                         '7/1': [],
                         '9/1': [8],
                         '8/1': [9],
                         '10/1': [],
                         '12/1': [14],
                         '11/1': [15],
                         '20/1': [],
                         '22/1': [24],
                         '21/1': [25],
                         '24/1': [],
                         '26/1': [27],
                         '25/1': [28]},
                        {'1/1': [1],
                         '3/1': [3],
                         '2/1': [2],
                         '7/1': [8],
                         '9/1': [10],
                         '8/1': [9],
                         '10/1': [11],
                         '12/1': [13],
                         '11/1': [12],
                         '20/1': [24],
                         '22/1': [26],
                         '21/1': [25],
                         '24/1': [28],
                         '26/1': [30],
                         '25/1': [29]}),
 'lxx/swete/Ps/42/3': ('Psalms 42:3',
                       {3: 'your', 4: 'light', 6: 'your', 7: 'truth', 21: 'your', 22: 'dwellings'},
                       {'2/1': [],
                        '4/1': [3],
                        '3/1': [4],
                        '6/1': [],
                        '8/1': [6],
                        '7/1': [7],
                        '21/1': [],
                        '23/1': [21],
                        '22/1': [22]},
                       {'2/1': [3],
                        '4/1': [5],
                        '3/1': [4],
                        '6/1': [7],
                        '8/1': [9],
                        '7/1': [8],
                        '21/1': [23],
                        '23/1': [25],
                        '22/1': [24]}),
 'lxx/swete/Ps/43/4': ('Psalms 43:4',
                       {6: 'their', 7: 'sword', 15: 'their', 16: 'arm', 27: 'your', 28: 'arm'},
                       {'4/1': [],
                        '6/1': [6],
                        '5/1': [7],
                        '10/1': [],
                        '12/1': [15],
                        '11/1': [16],
                        '21/1': [],
                        '23/1': [27],
                        '22/1': [28]},
                       {'4/1': [4],
                        '6/1': [6],
                        '5/1': [5],
                        '10/1': [11],
                        '12/1': [13],
                        '11/1': [12],
                        '21/1': [23],
                        '23/1': [25],
                        '22/1': [24]}),
 'lxx/swete/Ps/43/25': ('Psalms 43:25',
                        {5: 'your', 6: 'face', 10: 'our', 11: 'poverty', 13: 'our', 14: 'affliction', 12: 'and'},
                        {'3/1': [],
                         '5/1': [5],
                         '4/1': [6],
                         '8/1': [],
                         '10/1': [10],
                         '9/1': [11],
                         '12/1': [],
                         '14/1': [13],
                         '13/1': [14],
                         '11/1': [12]},
                        {'3/1': [4],
                         '5/1': [6],
                         '4/1': [5],
                         '8/1': [12],
                         '10/1': [14],
                         '9/1': [13],
                         '12/1': [16],
                         '14/1': [18],
                         '13/1': [17],
                         '11/1': [15]}),
 'lxx/swete/Ps/44/2': ('Psalms 44:2',
                       {1: 'My', 2: 'heart', 11: 'my', 12: 'works', 17: 'My', 18: 'tongue'},
                       {'2/1': [],
                        '4/1': [1],
                        '3/1': [2],
                        '9/1': [],
                        '11/1': [11],
                        '10/1': [12],
                        '14/1': [],
                        '16/1': [17],
                        '15/1': [18]},
                       {'2/1': [3],
                        '4/1': [5],
                        '3/1': [4],
                        '9/1': [12],
                        '11/1': [14],
                        '10/1': [13],
                        '14/1': [18],
                        '16/1': [20],
                        '15/1': [19]})}
SCOPED_ARTICLES_AND_DATIVE_CASES.update(SWETE_PS_POSSESSIVE_FOURTH_CASES)
SWETE_PS56_CASES={'lxx/swete/Ps/56/2': ('Psalms 56:2',
                       {14: 'my', 15: 'soul'},
                       {'11/1': [], '13/1': [14], '12/1': [15]},
                       {'11/1': [16], '13/1': [18], '12/1': [17]}),
 'lxx/swete/Ps/56/4': ('Psalms 56:4',
                       {20: 'his', 21: 'mercy', 23: 'his', 24: 'truth'},
                       {'16/1': [], '18/1': [20], '17/1': [21], '20/1': [], '22/1': [23], '21/1': [24]},
                       {'16/1': [20], '18/1': [22], '17/1': [21], '20/1': [24], '22/1': [26], '21/1': [25]}),
 'lxx/swete/Ps/56/5': ('Psalms 56:5',
                       {4: 'my', 5: 'soul', 22: 'their', 23: 'teeth', 31: 'their', 32: 'tongue'},
                       {'3/1': [],
                        '5/1': [4],
                        '4/1': [5],
                        '13/1': [],
                        '15/1': [22],
                        '14/1': [23],
                        '20/1': [],
                        '22/1': [31],
                        '21/1': [32]},
                       {'3/1': [4],
                        '5/1': [6],
                        '4/1': [5],
                        '13/1': [19],
                        '15/1': [21],
                        '14/1': [20],
                        '20/1': [27],
                        '22/1': [29],
                        '21/1': [28]}),
 'lxx/swete/Ps/56/6': ('Psalms 56:6',
                       {11: 'your', 12: 'glory'},
                       {'12/1': [], '14/1': [11], '13/1': [12]},
                       {'12/1': [13], '14/1': [15], '13/1': [14]}),
 'lxx/swete/Ps/56/7': ('Psalms 56:7',
                       {11: 'my', 12: 'soul'},
                       {'8/1': [], '10/1': [11], '9/1': [12]},
                       {'8/1': [12], '10/1': [14], '9/1': [13]}),
 'lxx/swete/Ps/56/8': ('Psalms 56:8',
                       {1: 'My', 2: 'heart', 8: 'my', 9: 'heart'},
                       {'2/1': [], '4/1': [1], '3/1': [2], '8/1': [], '10/1': [8], '9/1': [9]},
                       {'2/1': [2], '4/1': [4], '3/1': [3], '8/1': [8], '10/1': [10], '9/1': [9]}),
 'lxx/swete/Ps/56/9': ('Psalms 56:9',
                       {3: 'my', 4: 'glory'},
                       {'2/1': [], '4/1': [3], '3/1': [4]},
                       {'2/1': [2], '4/1': [4], '3/1': [3]}),
 'lxx/swete/Ps/56/11': ('Psalms 56:11',
                        {2: 'your', 3: 'mercy', 13: 'your', 14: 'truth'},
                        {'6/1': [], '8/1': [2], '7/1': [3], '13/1': [], '15/1': [13], '14/1': [14]},
                        {'6/1': [10], '8/1': [12], '7/1': [11], '13/1': [19], '15/1': [21], '14/1': [20]}),
 'lxx/swete/Ps/56/12': ('Psalms 56:12',
                        {11: 'your', 12: 'glory'},
                        {'12/1': [], '14/1': [11], '13/1': [12]},
                        {'12/1': [13], '14/1': [15], '13/1': [14]})}
SCOPED_ARTICLES_AND_DATIVE_CASES.update(SWETE_PS56_CASES)

SWETE_PS58_CASES={'lxx/swete/Ps/58/1': ('Psalms 58:1',
                       {28: 'his', 29: 'house'},
                       {'16/1': [], '18/1': [28], '17/1': [29]},
                       {'16/1': [20], '18/1': [22], '17/1': [21]}),
 'lxx/swete/Ps/58/2': ('Psalms 58:2',
                       {4: 'my', 5: 'enemies'},
                       {'4/1': [], '6/1': [4], '5/1': [5]},
                       {'4/1': [5], '6/1': [7], '5/1': [6]}),
 'lxx/swete/Ps/58/4': ('Psalms 58:4',
                       {6: 'my', 7: 'soul', 16: 'my', 17: 'lawlessness', 20: 'my', 21: 'sin'},
                       {'4/1': [],
                        '6/1': [6],
                        '5/1': [7],
                        '12/1': [],
                        '14/1': [16],
                        '13/1': [17],
                        '16/1': [],
                        '18/1': [20],
                        '17/1': [21]},
                       {'4/1': [5],
                        '6/1': [7],
                        '5/1': [6],
                        '12/1': [15],
                        '14/1': [17],
                        '13/1': [16],
                        '16/1': [19],
                        '18/1': [21],
                        '17/1': [20]}),
 'lxx/swete/Ps/58/8': ('Psalms 58:8',
                       {8: 'their', 9: 'mouth', 16: 'their', 17: 'lips'},
                       {'4/1': [], '6/1': [8], '5/1': [9], '10/1': [], '12/1': [16], '11/1': [17]},
                       {'4/1': [7], '6/1': [9], '5/1': [8], '10/1': [14], '12/1': [16], '11/1': [15]}),
 'lxx/swete/Ps/58/10': ('Psalms 58:10',
                        {4: 'my', 5: 'strength'},
                        {'1/1': [], '3/1': [4], '2/1': [5]},
                        {'1/1': [1], '3/1': [3], '2/1': [2]}),
 'lxx/swete/Ps/58/11': ('Psalms 58:11',
                        {1: 'My', 2: 'God', 4: 'his', 5: 'mercy', 11: 'My', 12: 'God', 19: 'my', 20: 'enemies'},
                        {'1/1': [],
                         '3/1': [1],
                         '2/1': [2],
                         '4/1': [],
                         '6/1': [4],
                         '5/1': [5],
                         '9/1': [],
                         '11/1': [11],
                         '10/1': [12],
                         '15/1': [19],
                         '16/1': [20],
                         '17/1': [19]},
                        {'1/1': [1],
                         '3/1': [3],
                         '2/1': [2],
                         '4/1': [4],
                         '6/1': [6],
                         '5/1': [5],
                         '9/1': [11],
                         '11/1': [13],
                         '10/1': [12],
                         '15/1': [19],
                         '16/1': [20],
                         '17/1': [21]}),
 'lxx/swete/Ps/58/12': ('Psalms 58:12',
                        {9: 'your', 10: 'law', 15: 'your', 16: 'power', 22: 'my', 23: 'defender'},
                        {'7/1': [],
                         '9/1': [9],
                         '8/1': [10],
                         '13/1': [],
                         '15/1': [15],
                         '14/1': [16],
                         '19/1': [],
                         '21/1': [22],
                         '20/1': [23]},
                        {'7/1': [9],
                         '9/1': [11],
                         '8/1': [10],
                         '13/1': [15],
                         '15/1': [17],
                         '14/1': [16],
                         '19/1': [22],
                         '21/1': [24],
                         '20/1': [23]}),
 'lxx/swete/Ps/58/13': ('Psalms 58:13',
                        {17: 'their', 18: 'pride'},
                        {'10/1': [], '12/1': [17], '11/1': [18]},
                        {'10/1': [15], '12/1': [17], '11/1': [16]}),
 'lxx/swete/Ps/58/17': ('Psalms 58:17',
                        {12: 'your',
                         13: 'mercy',
                         5: 'of',
                         7: 'strength',
                         6: 'your',
                         14: 'in',
                         15: 'the',
                         16: 'morning'},
                        {'11/1': [],
                         '13/1': [12],
                         '12/1': [13],
                         '4/1': [5],
                         '5/1': [7],
                         '6/1': [6],
                         '9/1': [14, 15],
                         '10/1': [16]},
                        {'11/1': [14],
                         '13/1': [16],
                         '12/1': [15],
                         '4/1': [5, 6],
                         '5/1': [7],
                         '6/1': [8],
                         '9/1': [12],
                         '10/1': [13]}),
 'lxx/swete/Ps/58/18': ('Psalms 58:18',
                        {11: 'my',
                         12: 'God',
                         20: 'my',
                         21: 'God',
                         23: 'my',
                         24: 'mercy',
                         2: 'helper',
                         1: 'My',
                         18: 'helper',
                         17: 'my'},
                        {'5/1': [],
                         '7/1': [11],
                         '6/1': [12],
                         '12/1': [],
                         '14/1': [20],
                         '13/1': [21],
                         '15/1': [],
                         '17/1': [23],
                         '16/1': [24],
                         '1/1': [2],
                         '2/1': [1],
                         '9/1': [18],
                         '10/1': [17]},
                        {'5/1': [9],
                         '7/1': [11],
                         '6/1': [10],
                         '12/1': [17],
                         '14/1': [19],
                         '13/1': [18],
                         '15/1': [20],
                         '17/1': [22],
                         '16/1': [21],
                         '1/1': [1],
                         '2/1': [2],
                         '9/1': [13],
                         '10/1': [14]})}
SCOPED_ARTICLES_AND_DATIVE_CASES.update(SWETE_PS58_CASES)

SWETE_PS59_61_CASES={'lxx/swete/Ps/59/4': ('Psalms 59:4',
                       {11: 'its', 12: 'fractures'},
                       {'8/1': [], '10/1': [11], '9/1': [12]},
                       {'8/1': [10], '10/1': [12], '9/1': [11]}),
 'lxx/swete/Ps/59/10': ('Psalms 59:10',
                        {15: 'my', 16: 'sandal'},
                        {'10/1': [], '12/1': [15], '11/1': [16]},
                        {'10/1': [15], '12/1': [17], '11/1': [16]}),
 'lxx/swete/Ps/59/12': ('Psalms 59:12',
                        {24: 'our', 25: 'forces'},
                        {'14/1': [], '16/1': [24], '15/1': [25]},
                        {'14/1': [21], '16/1': [23], '15/1': [22]}),
 'lxx/swete/Ps/60/2': ('Psalms 60:2',
                       {3: 'my', 4: 'plea', 8: 'my', 9: 'prayer'},
                       {'2/1': [], '4/1': [3], '3/1': [4], '6/1': [], '8/1': [8], '7/1': [9]},
                       {'2/1': [3], '4/1': [5], '3/1': [4], '6/1': [8], '8/1': [10], '7/1': [9]}),
 'lxx/swete/Ps/60/3': ('Psalms 60:3',
                       {12: 'my', 13: 'heart'},
                       {'12/1': [], '14/1': [12], '13/1': [13]},
                       {'12/1': [15], '14/1': [17], '13/1': [16]}),
 'lxx/swete/Ps/60/5': ('Psalms 60:5',
                       {5: 'your', 6: 'dwelling'},
                       {'3/1': [], '5/1': [5], '4/1': [6]},
                       {'3/1': [5], '5/1': [7], '4/1': [6]}),
 'lxx/swete/Ps/60/9': ('Psalms 60:9',
                       {17: 'my', 18: 'vows'},
                       {'14/1': [], '16/1': [17], '15/1': [18]},
                       {'14/1': [21], '16/1': [23], '15/1': [22]}),
 'lxx/swete/Ps/61/3': ('Psalms 61:3',
                       {5: 'my', 6: 'God'},
                       {'4/1': [], '6/1': [5], '5/1': [6]},
                       {'4/1': [4], '6/1': [6], '5/1': [5]}),
 'lxx/swete/Ps/61/5': ('Psalms 61:5',
                       {7: 'my', 8: 'honor'},
                       {'2/1': [], '4/1': [7], '3/1': [8]},
                       {'2/1': [2], '4/1': [4], '3/1': [3]}),
 'lxx/swete/Ps/61/6': ('Psalms 61:6',
                       {10: 'my', 11: 'endurance'},
                       {'10/1': [], '12/1': [10], '11/1': [11]},
                       {'10/1': [12], '12/1': [14], '11/1': [13]}),
 'lxx/swete/Ps/61/8': ('Psalms 61:8',
                       {4: 'my', 5: 'glory', 19: 'my', 20: 'hope'},
                       {'8/1': [], '10/1': [4], '9/1': [5], '18/1': [], '20/1': [19], '19/1': [20]},
                       {'8/1': [8], '10/1': [10], '9/1': [9], '18/1': [19], '20/1': [21], '19/1': [20]})}
SCOPED_ARTICLES_AND_DATIVE_CASES.update(SWETE_PS59_61_CASES)


SWETE_PS62_65_CASES={'lxx/swete/Ps/62/2': ('Psalms 62:2',
                       {3: 'my', 4: 'God', 12: 'My', 13: 'soul', 20: 'my', 21: 'flesh'},
                       {'3/1': [],
                        '5/1': [3],
                        '4/1': [4],
                        '11/1': [],
                        '13/1': [12],
                        '12/1': [13],
                        '16/1': [],
                        '18/1': [20],
                        '17/1': [21]},
                       {'3/1': [3],
                        '5/1': [5],
                        '4/1': [4],
                        '11/1': [14],
                        '13/1': [16],
                        '12/1': [15],
                        '16/1': [21],
                        '18/1': [23],
                        '17/1': [22]}),
 'lxx/swete/Ps/62/3': ('Psalms 62:3',
                       {13: 'your', 14: 'power', 16: 'your', 17: 'glory'},
                       {'9/1': [], '11/1': [13], '10/1': [14], '13/1': [], '15/1': [16], '14/1': [17]},
                       {'9/1': [14], '11/1': [16], '10/1': [15], '13/1': [18], '15/1': [20], '14/1': [19]}),
 'lxx/swete/Ps/62/4': ('Psalms 62:4',
                       {2: 'your', 3: 'mercy', 9: 'my', 10: 'lips'},
                       {'3/1': [], '5/1': [2], '4/1': [3], '8/1': [], '10/1': [9], '9/1': [10]},
                       {'3/1': [3], '5/1': [5], '4/1': [4], '8/1': [8], '10/1': [10], '9/1': [9]}),
 'lxx/swete/Ps/62/5': ('Psalms 62:5',
                       {7: 'my', 8: 'life', 11: 'your', 12: 'name', 16: 'my', 17: 'hands'},
                       {'5/1': [],
                        '7/1': [7],
                        '6/1': [8],
                        '9/1': [],
                        '11/1': [11],
                        '10/1': [12],
                        '13/1': [],
                        '15/1': [16],
                        '14/1': [17]},
                       {'5/1': [7],
                        '7/1': [9],
                        '6/1': [8],
                        '9/1': [11],
                        '11/1': [13],
                        '10/1': [12],
                        '13/1': [17],
                        '15/1': [19],
                        '14/1': [18]}),
 'lxx/swete/Ps/62/6': ('Psalms 62:6',
                       {2: 'my', 3: 'soul', 18: 'your', 19: 'name'},
                       {'6/1': [], '8/1': [2], '7/1': [3], '13/1': [], '15/1': [18], '14/1': [19]},
                       {'6/1': [10], '8/1': [12], '7/1': [11], '13/1': [19], '15/1': [21], '14/1': [20]}),
 'lxx/swete/Ps/62/9': ('Psalms 62:9',
                       {1: 'My', 2: 'soul'},
                       {'2/1': [], '4/1': [1], '3/1': [2]},
                       {'2/1': [2], '4/1': [4], '3/1': [3]}),
 'lxx/swete/Ps/62/10': ('Psalms 62:10',
                        {4: 'my', 5: 'soul'},
                        {'6/1': [], '8/1': [4], '7/1': [5]},
                        {'6/1': [6], '8/1': [8], '7/1': [7]}),
 'lxx/swete/Ps/63/2': ('Psalms 63:2',
                       {3: 'my', 4: 'prayer', 15: 'my', 16: 'soul'},
                       {'4/1': [], '6/1': [3], '5/1': [4], '17/1': [], '19/1': [15], '18/1': [16]},
                       {'4/1': [5], '6/1': [7], '5/1': [6], '17/1': [20], '19/1': [22], '18/1': [21]}),
 'lxx/swete/Ps/63/4': ('Psalms 63:4',
                       {3: 'their', 4: 'tongues'},
                       {'5/1': [], '7/1': [3], '6/1': [4]},
                       {'5/1': [6], '7/1': [8], '6/1': [7]}),
 'lxx/swete/Ps/63/9': ('Psalms 63:9',
                       {2: 'their', 3: 'tongues'},
                       {'4/1': [], '6/1': [2], '5/1': [3]},
                       {'4/1': [6], '6/1': [8], '5/1': [7]}),
 'lxx/swete/Ps/64/5': ('Psalms 64:5',
                       {18: 'your', 19: 'courts', 33: 'Your', 34: 'temple'},
                       {'8/1': [], '10/1': [18], '9/1': [19], '19/1': [], '21/1': [33], '20/1': [34]},
                       {'8/1': [14], '10/1': [16], '9/1': [15], '19/1': [30], '21/1': [32], '20/1': [31]}),
 'lxx/swete/Ps/64/6': ('Psalms 64:6',
                       {10: 'our', 11: 'savior'},
                       {'8/1': [], '10/1': [10], '9/1': [11]},
                       {'8/1': [8], '10/1': [10], '9/1': [9]}),
 'lxx/swete/Ps/64/7': ('Psalms 64:7',
                       {5: 'your', 6: 'strength'},
                       {'4/1': [], '6/1': [5], '5/1': [6]},
                       {'4/1': [4], '6/1': [6], '5/1': [5]}),
 'lxx/swete/Ps/64/10': ('Psalms 64:10',
                        {28: 'their', 29: 'food', 34: 'your', 35: 'preparation'},
                        {'18/1': [], '20/1': [28], '19/1': [29], '23/1': [], '25/1': [34], '24/1': [35]},
                        {'18/1': [27], '20/1': [29], '19/1': [28], '23/1': [32], '25/1': [34], '24/1': [33]}),
 'lxx/swete/Ps/64/12': ('Psalms 64:12',
                        {10: 'your', 11: 'goodness', 14: 'your', 15: 'plains'},
                        {'6/1': [], '8/1': [10], '7/1': [11], '10/1': [], '12/1': [14], '11/1': [15]},
                        {'6/1': [9, 10], '8/1': [12], '7/1': [11], '10/1': [14], '12/1': [16], '11/1': [15]}),
 'lxx/swete/Ps/65/3': ('Psalms 65:3',
                       {9: 'your', 10: 'works'},
                       {'6/1': [], '8/1': [9], '7/1': [10]},
                       {'6/1': [7], '8/1': [9], '7/1': [8]}),
 'lxx/swete/Ps/65/7': ('Psalms 65:7',
                       {12: 'His', 13: 'eyes'},
                       {'9/1': [], '11/1': [12], '10/1': [13]},
                       {'9/1': [12], '11/1': [14], '10/1': [13]}),
 'lxx/swete/Ps/65/8': ('Psalms 65:8',
                       {2: 'our', 3: 'God'},
                       {'3/1': [], '5/1': [2], '4/1': [3]},
                       {'3/1': [3], '5/1': [5], '4/1': [4]}),
 'lxx/swete/Ps/65/9': ('Psalms 65:9',
                       {5: 'my', 6: 'soul', 12: 'my', 13: 'feet'},
                       {'3/1': [], '5/1': [5], '4/1': [6], '13/1': [], '15/1': [12], '14/1': [13]},
                       {'3/1': [5], '5/1': [7], '4/1': [6], '13/1': [15], '15/1': [17], '14/1': [16]}),
 'lxx/swete/Ps/65/12': ('Psalms 65:12',
                        {6: 'our', 7: 'heads'},
                        {'4/1': [], '6/1': [6], '5/1': [7]},
                        {'4/1': [6], '6/1': [8], '5/1': [7]}),
 'lxx/swete/Ps/65/13': ('Psalms 65:13',
                        {5: 'your', 6: 'house', 15: 'my', 16: 'vows'},
                        {'3/1': [], '5/1': [5], '4/1': [6], '10/1': [], '12/1': [15], '11/1': [16]},
                        {'3/1': [5], '5/1': [7], '4/1': [6], '10/1': [17], '12/1': [19], '11/1': [18]}),
 'lxx/swete/Ps/65/14': ('Psalms 65:14',
                        {2: 'my', 3: 'lips', 6: 'my', 7: 'mouth', 10: 'my', 11: 'distress'},
                        {'3/1': [],
                         '5/1': [2],
                         '4/1': [3],
                         '8/1': [],
                         '10/1': [6],
                         '9/1': [7],
                         '12/1': [],
                         '14/1': [10],
                         '13/1': [11]},
                        {'3/1': [3],
                         '5/1': [5],
                         '4/1': [4],
                         '8/1': [8],
                         '10/1': [10],
                         '9/1': [9],
                         '12/1': [12],
                         '14/1': [14],
                         '13/1': [13]}),
 'lxx/swete/Ps/65/17': ('Psalms 65:17',
                        {15: 'my', 16: 'tongue'},
                        {'10/1': [], '12/1': [15], '11/1': [16]},
                        {'10/1': [14], '12/1': [16], '11/1': [15]}),
 'lxx/swete/Ps/65/20': ('Psalms 65:20',
                        {10: 'my', 11: 'prayer', 13: 'his', 14: 'mercy'},
                        {'7/1': [], '9/1': [10], '8/1': [11], '11/1': [], '13/1': [13], '12/1': [14]},
                        {'7/1': [8], '9/1': [10], '8/1': [9], '11/1': [12], '13/1': [14], '12/1': [13]})}
SCOPED_ARTICLES_AND_DATIVE_CASES.update(SWETE_PS62_65_CASES)


SWETE_PS66_68_CASES={'lxx/swete/Ps/66/2': ('Psalms 66:2',
                       {14: 'his', 15: 'face'},
                       {'9/1': [], '11/1': [14], '10/1': [15]},
                       {'9/1': [16], '11/1': [18], '10/1': [17]}),
 'lxx/swete/Ps/66/3': ('Psalms 66:3',
                       {6: 'your', 7: 'way'},
                       {'6/1': [], '8/1': [6], '7/1': [7]},
                       {'6/1': [8], '8/1': [10], '7/1': [9]}),
 'lxx/swete/Ps/66/7': ('Psalms 66:7',
                       {4: 'its', 5: 'fruit', 10: 'our', 11: 'God'},
                       {'3/1': [], '5/1': [4], '4/1': [5], '10/1': [], '12/1': [10], '11/1': [11]},
                       {'3/1': [3], '5/1': [5], '4/1': [4], '10/1': [12], '12/1': [14], '11/1': [13]}),
 'lxx/swete/Ps/67/8': ('Psalms 67:8',
                       {8: 'your', 9: 'people'},
                       {'8/1': [], '10/1': [8], '9/1': [9]},
                       {'8/1': [9], '10/1': [11], '9/1': [10]}),
 'lxx/swete/Ps/67/21': ('Psalms 67:21',
                        {1: 'Our', 2: 'God'},
                        {'1/1': [], '3/1': [1], '2/1': [2]},
                        {'1/1': [1], '3/1': [3], '2/1': [2]}),
 'lxx/swete/Ps/67/30': ('Psalms 67:30',
                        {2: 'your', 3: 'temple'},
                        {'2/1': [], '4/1': [2], '3/1': [3]},
                        {'2/1': [2], '4/1': [4], '3/1': [3]}),
 'lxx/swete/Ps/67/34': ('Psalms 67:34',
                        {25: 'his', 26: 'voice'},
                        {'16/1': [], '18/1': [25], '17/1': [26]},
                        {'16/1': [23], '18/1': [25], '17/1': [24]}),
 'lxx/swete/Ps/67/35': ('Psalms 67:35',
                        {6: 'His', 7: 'majesty', 12: 'his', 13: 'power'},
                        {'8/1': [], '10/1': [6], '9/1': [7], '12/1': [], '14/1': [12], '13/1': [13]},
                        {'8/1': [9], '10/1': [11], '9/1': [10], '12/1': [13], '14/1': [15], '13/1': [14]}),
 'lxx/swete/Ps/68/4': ('Psalms 68:4',
                       {7: 'My', 8: 'throat', 12: 'My', 13: 'eyes', 19: 'my', 20: 'God'},
                       {'4/1': [],
                        '6/1': [7],
                        '5/1': [8],
                        '8/1': [],
                        '10/1': [12],
                        '9/1': [13],
                        '15/1': [],
                        '17/1': [19],
                        '16/1': [20]},
                       {'4/1': [8],
                        '6/1': [10],
                        '5/1': [9],
                        '8/1': [12],
                        '10/1': [14],
                        '9/1': [13],
                        '15/1': [20],
                        '17/1': [22],
                        '16/1': [21]}),
 'lxx/swete/Ps/68/6': ('Psalms 68:6',
                       {5: 'my', 6: 'foolishness', 9: 'my', 10: 'offenses'},
                       {'5/1': [], '7/1': [5], '6/1': [6], '9/1': [], '11/1': [9], '10/1': [10]},
                       {'5/1': [5], '7/1': [7], '6/1': [6], '9/1': [9], '11/1': [11], '10/1': [10]}),
 'lxx/swete/Ps/68/8': ('Psalms 68:8',
                       {10: 'my', 11: 'face'},
                       {'8/1': [], '10/1': [10], '9/1': [11]},
                       {'8/1': [12], '10/1': [14], '9/1': [13]}),
 'lxx/swete/Ps/68/11': ('Psalms 68:11',
                        {5: 'my', 6: 'soul'},
                        {'5/1': [], '7/1': [5], '6/1': [6]},
                        {'5/1': [7], '7/1': [9], '6/1': [8]}),
 'lxx/swete/Ps/68/17': ('Psalms 68:17',
                        {7: 'your', 8: 'mercy'},
                        {'6/1': [], '8/1': [7], '7/1': [8]},
                        {'6/1': [6], '8/1': [8], '7/1': [7]}),
 'lxx/swete/Ps/68/19': ('Psalms 68:19',
                        {12: 'my', 13: 'enemies'},
                        {'9/1': [], '11/1': [12], '10/1': [13]},
                        {'9/1': [12], '11/1': [14], '10/1': [13]}),
 'lxx/swete/Ps/68/20': ('Psalms 68:20',
                        {4: 'my', 5: 'reproach', 7: 'my', 8: 'shame', 10: 'my', 11: 'disgrace'},
                        {'4/1': [],
                         '6/1': [4],
                         '5/1': [5],
                         '8/1': [],
                         '10/1': [7],
                         '9/1': [8],
                         '12/1': [],
                         '14/1': [10],
                         '13/1': [11]},
                        {'4/1': [4],
                         '6/1': [6],
                         '5/1': [5],
                         '8/1': [8],
                         '10/1': [10],
                         '9/1': [9],
                         '12/1': [12],
                         '14/1': [14],
                         '13/1': [13]}),
 'lxx/swete/Ps/68/21': ('Psalms 68:21',
                        {1: 'My', 2: 'soul'},
                        {'3/1': [], '5/1': [1], '4/1': [2]},
                        {'3/1': [3], '5/1': [5], '4/1': [4]}),
 'lxx/swete/Ps/68/22': ('Psalms 68:22',
                        {6: 'my', 7: 'food', 11: 'my', 12: 'thirst'},
                        {'4/1': [], '6/1': [6], '5/1': [7], '10/1': [], '12/1': [11], '11/1': [12]},
                        {'4/1': [5], '6/1': [7], '5/1': [6], '10/1': [11], '12/1': [13], '11/1': [12]}),
 'lxx/swete/Ps/68/23': ('Psalms 68:23',
                        {2: 'their', 3: 'table'},
                        {'2/1': [], '4/1': [2], '3/1': [3]},
                        {'2/1': [4], '4/1': [6], '3/1': [5]}),
 'lxx/swete/Ps/68/24': ('Psalms 68:24',
                        {2: 'their', 3: 'eyes'},
                        {'2/1': [], '4/1': [2], '3/1': [3]},
                        {'2/1': [5], '4/1': [7], '3/1': [6]}),
 'lxx/swete/Ps/68/25': ('Psalms 68:25',
                        {3: 'your', 4: 'anger'},
                        {'4/1': [], '6/1': [3], '5/1': [4]},
                        {'4/1': [5], '6/1': [7], '5/1': [6]}),
 'lxx/swete/Ps/68/26': ('Psalms 68:26',
                        {2: 'their', 3: 'dwelling', 9: 'their', 10: 'dwellings'},
                        {'2/1': [], '4/1': [2], '3/1': [3], '8/1': [], '10/1': [9], '9/1': [10]},
                        {'2/1': [4], '4/1': [6], '3/1': [5], '8/1': [10], '10/1': [12], '9/1': [11]}),
 'lxx/swete/Ps/68/28': ('Psalms 68:28',
                        {4: 'their', 5: 'lawlessness'},
                        {'4/1': [], '6/1': [4], '5/1': [5]},
                        {'4/1': [4], '6/1': [6], '5/1': [5]})}
SCOPED_ARTICLES_AND_DATIVE_CASES.update(SWETE_PS66_68_CASES)


with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.getenv('CHROMIUM'))
 for width in (1280,390):
  p=b.new_page(viewport={'width':width,'height':850},has_touch=width<500,service_workers='block')
  p.set_default_timeout(30000)
  for r,(label,words,direct,literal) in SCOPED_ARTICLES_AND_DATIVE_CASES.items():
   is_lxx=r.startswith('lxx/')
   params=urlencode({'ref':label,'view':'range' if is_lxx else 'study','reading':'lxx' if is_lxx else 'mt', **({'rangeTradition':'lxx'} if is_lxx else {})})
   p.goto(f'{BASE}/ot/?sample={quote(r)}#{params}',wait_until='domcontentloaded')
   card=p.locator(f'[data-verse-id="{r}"]:visible').first
   def interact(button):
    p.locator('header').first.dispatch_event('click')
    if width==390: button.tap()
    else: button.dispatch_event('pointerenter',{'pointerType':'mouse'})
   def highlights(layer):
    return set(card.locator(f'.layer-{layer} button.active').evaluate_all("(ts) => ts.map(t => t.dataset.token)"))
   for sid in direct:
    orig=card.locator(f'.layer-original button[data-token="{r}/src/{sid}"]')
    expect(orig).to_be_visible(timeout=25000)
    interact(orig)
    for layer,mapping in [('direct',direct),('literal',literal)]:
     expected={f'{r}/{layer}/{n}' for n in mapping[sid]}
     assert highlights(layer)==expected,(width,r,layer,sid,highlights(layer),expected)
   for layer,mapping in [('direct',direct),('literal',literal)]:
    for slot in {n for targets in mapping.values() for n in targets}:
     button=card.locator(f'.layer-{layer} button[data-token="{r}/{layer}/{slot}"]')
     if layer=='direct': expect(button).to_have_text(words[slot])
     interact(button)
     expected={f'{r}/src/{sid}' for sid,tt in mapping.items() if slot in tt}
     actual=highlights('original')
     assert (actual==expected if layer=='direct' else expected<=actual),(width,r,layer,slot,actual,expected)
   print(width,r,'articles and dative alignment',flush=True)
  for r,(label,words,direct,literal) in DURATION_LINK_CASES.items():
   is_lxx=r.startswith('lxx/')
   params=urlencode({'ref':label,'view':'range' if is_lxx else 'study','reading':'lxx' if is_lxx else 'mt', **({'rangeTradition':'lxx'} if is_lxx else {})})
   p.goto(f'{BASE}/ot/?sample={quote(r)}#{params}',wait_until='domcontentloaded')
   card=p.locator(f'[data-verse-id="{r}"]:visible').first
   def interact(button):
    p.locator('header').first.dispatch_event('click')
    if width==390: button.tap()
    else: button.dispatch_event('pointerenter',{'pointerType':'mouse'})
   def highlights(layer):
    return set(card.locator(f'.layer-{layer} button.active').evaluate_all("(ts) => ts.map(t => t.dataset.token)"))
   for sid in direct:
    orig=card.locator(f'.layer-original button[data-token="{r}/src/{sid}"]')
    expect(orig).to_be_visible(timeout=25000)
    interact(orig)
    for layer,mapping in [('direct',direct),('literal',literal)]:
     expected={f'{r}/{layer}/{n}' for n in mapping[sid]}
     assert highlights(layer)==expected,(width,r,layer,sid,highlights(layer),expected)
   for layer,mapping in [('direct',direct),('literal',literal)]:
    for slot in {n for targets in mapping.values() for n in targets}:
     button=card.locator(f'.layer-{layer} button[data-token="{r}/{layer}/{slot}"]')
     if layer=='direct': expect(button).to_have_text(words[slot])
     interact(button)
     expected={f'{r}/src/{sid}' for sid,tt in mapping.items() if slot in tt}
     actual=highlights('original')
     assert (actual==expected if layer=='direct' else expected<=actual),(width,r,layer,slot,actual,expected)
   print(width,r,'duration alignment',flush=True)
  for r,(label,words,direct,literal) in RECIPROCAL_LINK_CASES.items():
   is_lxx=r.startswith('lxx/')
   params=urlencode({'ref':label,'view':'range' if is_lxx else 'study','reading':'lxx' if is_lxx else 'mt', **({'rangeTradition':'lxx'} if is_lxx else {})})
   p.goto(f'{BASE}/ot/?sample={quote(r)}#{params}',wait_until='domcontentloaded')
   card=p.locator(f'[data-verse-id="{r}"]:visible').first
   def interact(button):
    p.locator('header').first.dispatch_event('click')
    if width==390: button.tap()
    else: button.dispatch_event('pointerenter',{'pointerType':'mouse'})
   def highlights(layer):
    return set(card.locator(f'.layer-{layer} button.active').evaluate_all("(ts) => ts.map(t => t.dataset.token)"))
   for sid in direct:
    orig=card.locator(f'.layer-original button[data-token="{r}/src/{sid}"]')
    expect(orig).to_be_visible(timeout=25000)
    interact(orig)
    for layer,mapping in [('direct',direct),('literal',literal)]:
     expected={f'{r}/{layer}/{n}' for n in mapping[sid]}
     assert highlights(layer)==expected,(width,r,layer,sid,highlights(layer),expected)
   for layer,mapping in [('direct',direct),('literal',literal)]:
    for slot in {n for targets in mapping.values() for n in targets}:
     button=card.locator(f'.layer-{layer} button[data-token="{r}/{layer}/{slot}"]')
     if layer=='direct': expect(button).to_have_text(words[slot])
     interact(button)
     expected={f'{r}/src/{sid}' for sid,tt in mapping.items() if slot in tt}
     actual=highlights('original')
     assert (actual==expected if layer=='direct' else expected<=actual),(width,r,layer,slot,actual,expected)
   print(width,r,'reciprocal alignment',flush=True)
  for label,r,links in [
   ('Deuteronomy 3:3','mt/wlc/Deut/3/3',{'05NH6/1':[(24,'without')],'05PP2/1':[(26,'leaving')],'05sgH/1':[(27,'to')],'05sgH/2':[(28,'him')],'057YZ/1':[(29,'a'),(30,'survivor')]}),
   ('Numbers 21:35','mt/wlc/Num/21/35',{'04b3m/1':[(13,'without')],'04t8x/1':[(14,'leaving')],'04nzh/1':[(15,'to')],'04nzh/2':[(16,'him')],'041Tt/1':[(17,'a'),(18,'survivor')]})
  ]:
   params=urlencode({'ref':label,'view':'study','reading':'mt'})
   p.goto(f'{BASE}/ot/?sample={quote(r)}#{params}',wait_until='domcontentloaded')
   card=p.locator(f'[data-verse-id="{r}"]:visible').first
   expect(card.locator('.layer-literal')).to_contain_text('until without leaving to him a survivor',timeout=25000)
   def trigger(button):
    p.locator('header').first.dispatch_event('click')
    if width==390: button.tap()
    else: button.dispatch_event('pointerenter',{'pointerType':'mouse'})
   def active(layer):
    return set(card.locator(f'.layer-{layer} button.active').evaluate_all("(ts) => ts.map(t => t.dataset.token)"))
   for sid,words in links.items():
    src=card.locator(f'.layer-original button[data-token="{r}/src/{sid}"]')
    trigger(src)
    assert active('literal')=={f'{r}/literal/{slot}' for slot,_ in words},(r,sid,active('literal'))
    for slot,word in words:
     dst=card.locator(f'.layer-literal button[data-token="{r}/literal/{slot}"]')
     expect(dst).to_have_text(word)
     trigger(dst)
     assert active('original')=={f'{r}/src/{sid}'},(r,sid,slot,active('original'))
   print(width,r,'literal survivor wording',flush=True)
  for r,(label,words,direct,literal) in COMPOUND_NUMBER_LINK_CASES.items():
   is_lxx=r.startswith('lxx/')
   params=urlencode({'ref':label,'view':'range' if is_lxx else 'study','reading':'lxx' if is_lxx else 'mt', **({'rangeTradition':'lxx'} if is_lxx else {})})
   p.goto(f'{BASE}/ot/?sample={quote(r)}#{params}',wait_until='domcontentloaded')
   card=p.locator(f'[data-verse-id="{r}"]:visible').first
   def interact(button):
    p.locator('header').first.dispatch_event('click')
    if width==390: button.tap()
    else: button.dispatch_event('pointerenter',{'pointerType':'mouse'})
   def highlights(layer):
    return set(card.locator(f'.layer-{layer} button.active').evaluate_all("(ts) => ts.map(t => t.dataset.token)"))
   for sid in direct:
    orig=card.locator(f'.layer-original button[data-token="{r}/src/{sid}"]')
    expect(orig).to_be_visible(timeout=25000)
    interact(orig)
    for layer,mapping in [('direct',direct),('literal',literal)]:
     expected={f'{r}/{layer}/{n}' for n in mapping[sid]}
     assert highlights(layer)==expected,(width,r,layer,sid,highlights(layer),expected)
   for layer,mapping in [('direct',direct),('literal',literal)]:
    for slot in {n for targets in mapping.values() for n in targets}:
     button=card.locator(f'.layer-{layer} button[data-token="{r}/{layer}/{slot}"]')
     if layer=='direct': expect(button).to_have_text(words[slot])
     interact(button)
     expected={f'{r}/src/{sid}' for sid,tt in mapping.items() if slot in tt}
     actual=highlights('original')
     assert (actual==expected if layer=='direct' else expected<=actual),(width,r,layer,slot,actual,expected)
   print(width,r,'compound number alignment',flush=True)
  for r,(label,words,direct,literal) in PARTIAL_FINITE_VERB_CASES.items():
   is_lxx=r.startswith('lxx/')
   params=urlencode({'ref':label,'view':'range' if is_lxx else 'study','reading':'lxx' if is_lxx else 'mt', **({'rangeTradition':'lxx'} if is_lxx else {})})
   p.goto(f'{BASE}/ot/?sample={quote(r)}#{params}',wait_until='domcontentloaded')
   card=p.locator(f'[data-verse-id="{r}"]:visible').first
   def interact(button):
    p.locator('header').first.dispatch_event('click')
    if width==390: button.tap()
    else: button.dispatch_event('pointerenter',{'pointerType':'mouse'})
   def highlights(layer):
    return set(card.locator(f'.layer-{layer} button.active').evaluate_all("(ts) => ts.map(t => t.dataset.token)"))
   for sid in direct:
    orig=card.locator(f'.layer-original button[data-token="{r}/src/{sid}"]')
    expect(orig).to_be_visible(timeout=25000)
    interact(orig)
    for layer,mapping in [('direct',direct),('literal',literal)]:
     expected={f'{r}/{layer}/{n}' for n in mapping[sid]}
     assert highlights(layer)==expected,(width,r,layer,sid,highlights(layer),expected)
   for layer,mapping in [('direct',direct),('literal',literal)]:
    for slot in {n for targets in mapping.values() for n in targets}:
     button=card.locator(f'.layer-{layer} button[data-token="{r}/{layer}/{slot}"]')
     if layer=='direct': expect(button).to_have_text(words[slot])
     interact(button)
     expected={f'{r}/src/{sid}' for sid,tt in mapping.items() if slot in tt}
     assert highlights('original')==expected,(width,r,layer,slot,highlights('original'),expected)
   print(width,r,'finite verb alignment',flush=True)
  for label,r,source_ids,surfaces,slots,words,morph in SWETE_VERB_PERSON_CASES:
   params=urlencode({'ref':label,'view':'range','reading':'lxx','rangeTradition':'lxx'})
   p.goto(f'{BASE}/ot/?sample={quote(r)}#{params}',wait_until='domcontentloaded')
   card=p.locator(f'[data-verse-id="{r}"]:visible').first
   orig=lambda sid:card.locator(f'.layer-original button[data-token="{r}/src/{sid}"]')
   active=lambda layer:set(card.locator(f'.layer-{layer} button.active').evaluate_all("(ts) => ts.map(t => t.dataset.token)"))
   original={r+'/src/'+sid for sid in source_ids}
   target_words={layer:SWETE_VERB_TARGET_OVERRIDES.get((r,layer),list(enumerate(words,start=slot)))
                 for layer,slot in zip(('literal','direct'),slots,strict=True)}
   for sid,surface in zip(source_ids,surfaces,strict=True):
    src=orig(sid)
    expect(src).to_have_text(surface,timeout=25000)
    p.locator('header').first.dispatch_event('click')
    if width==390: src.tap()
    else: src.dispatch_event('pointerenter',{'pointerType':'mouse'})
    for layer,pairs in target_words.items():
     expected={r+'/'+layer+'/'+str(slot) for slot,_ in pairs}
     assert active(layer)==expected,(r,layer,active(layer),expected)
   if r=='lxx/swete/Job/31/18':
    expect(card.locator('.layer-direct')).to_contain_text('I was bringing them up')
    expect(card.locator(f'.layer-direct button[data-token="{r}/direct/8"]')).to_have_count(0)
   # Reverse from the actual subject slot of each English layer.
   for layer,pairs in target_words.items():
    for slot,word in pairs:
     expect(card.locator(f'.layer-{layer} button[data-token="{r}/{layer}/{slot}"]')).to_have_text(word)
    first=pairs[0][0]
    dst=card.locator(f'.layer-{layer} button[data-token="{r}/{layer}/{first}"]')
    p.locator('header').first.dispatch_event('click')
    if width==390: dst.tap()
    else: dst.dispatch_event('pointerenter',{'pointerType':'mouse'})
    assert active('original')==original,(r,layer,active('original'),original)
   p.locator('header').first.dispatch_event('click')
   src=orig(source_ids[0])
   if width==390:
    src.tap()
    src.tap()
   else:
    src.dispatch_event('click',{'pointerType':'mouse'})
   panel=p.locator('#quickWordInfo')
   expect(panel).to_be_visible()
   expect(panel).to_contain_text('['+morph+']')
   panel.get_by_role('button',name='Close').dispatch_event('click')
   print(width,r,'verb person',morph,flush=True)

  for slug,v,sid,eng in [('1corinthians',1,'s16','testimony'),('hebrews',9,'s20','apart from')]:
   p.goto(f'{BASE}/nt/reader-lab.html#{slug}.2.{v}',wait_until='domcontentloaded')
   orig=p.locator(f'#greek [data-ids="{sid}"]')
   tgt=p.locator(f'#english [data-ids="{sid}"]')
   expect(tgt).to_have_text(eng)
   event='click' if width==390 else 'mouseover'
   orig.dispatch_event(event); expect(tgt).to_have_class(re.compile(r'\bactive\b'))
   if width==390: p.locator('header').dispatch_event('click')
   tgt.dispatch_event(event); expect(orig).to_have_class(re.compile(r'\bactive\b'))
   if slug=='hebrews':
    expect(p.locator('#english')).to_contain_text('apart from God')
    expect(p.locator('#notes')).to_contain_text('The pinned SBLGNT reads χωρὶς θεοῦ',use_inner_text=False)
   print(width,slug,v,flush=True)
  for slug,ch,v,sid,eng in [('romans',3,26,'s5','God,'),('2timothy',2,14,'s6','Lord,')]:
   p.goto(f'{BASE}/nt/reader-lab.html#{slug}.{ch}.{v}',wait_until='domcontentloaded')
   orig=p.locator(f'#greek [data-ids="{sid}"]')
   dst=p.locator(f'#literal [data-ids="{sid}"]')
   expect(dst).to_have_text(eng,timeout=25000,use_inner_text=False)
   # Hidden-by-choice literal layout still participates in the same exact hover graph.
   event='click' if width==390 else 'mouseover'
   orig.dispatch_event(event)
   expect(dst).to_have_class(re.compile(r'\bactive\b'))
   if width==390:p.locator('header').dispatch_event('click')
   dst.dispatch_event(event)
   expect(orig).to_have_class(re.compile(r'\bactive\b'))
   print(width,slug,ch,v,flush=True)
  # Exercise every approved recovered NT gloss through the same stock reader.
  by_verse={}
  for row in json.loads(Path(__file__).with_name('nt-reviewed-fallbacks.json').read_text()):
   by_verse.setdefault((row['book'],row['chapter'],row['verse']),[]).append(row)
  for (slug,ch,v),rows in by_verse.items():
   p.goto(f'{BASE}/nt/reader-lab.html#{slug}.{ch}.{v}',wait_until='domcontentloaded')
   event='click' if width==390 else 'mouseover'
   for row in rows:
    sid=f"s{row['position']+1}"
    orig=p.locator(f'#greek [data-ids="{sid}"]')
    dst=p.locator(f'#literal [data-ids="{sid}"]')
    expect(orig).to_have_text(row['source'],timeout=25000)
    expect(dst).to_have_text(row['literal'],use_inner_text=False)
    orig.dispatch_event(event)
    expect(dst).to_have_class(re.compile(r'\bactive\b'))
    if width==390:p.locator('header').dispatch_event('click')
    dst.dispatch_event(event)
    expect(orig).to_have_class(re.compile(r'\bactive\b'))
    if width==390:p.locator('header').dispatch_event('click')
   if (slug,ch,v)==('1corinthians',13,3):
    expect(p.locator('#literal')).to_contain_text('Even if I shall give away',use_inner_text=False)
    expect(p.locator('#literal')).not_to_contain_text('Even if if',use_inner_text=False)
   if (slug,ch,v)==('2corinthians',1,7):
    expect(p.locator('#literal')).not_to_contain_text('{7}',use_inner_text=False)
    expect(p.locator('#english [data-ids="s2"]')).to_have_count(0)
   witness={('colossians',1,22):('s3','you were reconciled','second-person plural passive'),
            ('hebrews',12,3):('s10','themselves','plural reflexive')}
   if (slug,ch,v) in witness:
    sid,eng,note=witness[(slug,ch,v)]
    expect(p.locator('#english')).to_contain_text(eng)
    expect(p.locator('#notes')).to_contain_text(note,use_inner_text=False)
    src=p.locator(f'#greek [data-ids="{sid}"]')
    dst=p.locator(f'#english [data-ids="{sid}"]').first
    src.dispatch_event(event)
    expect(dst).to_have_class(re.compile(r'\bactive\b'))
    if width==390:p.locator('header').dispatch_event('click')
    dst.dispatch_event(event)
    expect(src).to_have_class(re.compile(r'\bactive\b'))
   if (slug,ch,v)==('colossians',1,22):
    expect(p.locator('#literal')).not_to_contain_text('22 in',use_inner_text=False)
   if (slug,ch,v)==('2thessalonians',1,8):
    expect(p.locator('#literal')).to_contain_text('in flame of fire, inflicting',use_inner_text=False)
    expect(p.locator('#literal')).not_to_contain_text('{8}',use_inner_text=False)
   if (slug,ch,v)==('1timothy',6,21):
    expect(p.locator('#literal')).to_contain_text('The grace with you.',use_inner_text=False)
    expect(p.locator('#english [data-ids="s8"]')).to_have_count(0)
   if (slug,ch,v)==('luke',20,26):
    expect(p.locator('#english [data-ids="s5"]')).to_have_count(0)
   print(width,slug,ch,v,len(rows),flush=True)
  for row in json.loads(Path(__file__).with_name('nt-reviewed-literal-spans.json').read_text()):
   slug,ch,v=(row[x] for x in ('book','chapter','verse'))
   p.goto(f'{BASE}/nt/reader-lab.html#{slug}.{ch}.{v}',wait_until='domcontentloaded')
   event='click' if width==390 else 'mouseover'
   for step in row['rendered']:
    ids=step['ids']
    orig=[p.locator(f'#greek [data-ids="{sid}"]') for sid in ids]
    key=','.join(ids)
    dst=p.locator(f'#literal [data-ids="{key}"]').filter(has_text=re.compile('^'+re.escape(step['text'])+'$'))
    expect(dst).to_have_text(step['text'],timeout=25000,use_inner_text=False)
    assert set(dst.get_attribute('data-ids').split(','))==set(ids)
    for token in orig:
     token.dispatch_event(event)
     expect(dst).to_have_class(re.compile(r'\bactive\b'))
     if width==390:p.locator('header').dispatch_event('click')
    dst.dispatch_event(event)
    assert set(p.locator('#greek [data-ids].active').evaluate_all("(ts) => ts.flatMap(n => n.dataset.ids.split(','))"))==set(ids)
    if width==390:p.locator('header').dispatch_event('click')
   print(width,slug,ch,v,len(row['rendered']),flush=True)
  p.goto(f'{BASE}/nt/reader-lab.html#john.1.34',wait_until='domcontentloaded')
  expect(p.locator('#reference')).to_contain_text('John 1:34',timeout=25000)
  event='click' if width==390 else 'mouseover'
  for sid,greek,words in [('w6','οὗτός',['this','one']),('w9','ἐκλεκτὸς',['Chosen','One']),
                            ('w10','τοῦ',['of']),('w11','θεοῦ',['God'])]:
   source=p.locator(f'#greek [data-ids="{sid}"]')
   linked=p.locator(f'#literal [data-ids="{sid}"]')
   # Changing only the hash loads the passage asynchronously; an unchanged
   # source ID may still identify a word in the preceding passage.
   expect(source).to_have_text(greek,timeout=25000)
   expect(linked).to_have_text(words,timeout=25000,use_inner_text=False)
   source.dispatch_event(event)
   expect(p.locator('#literal [data-ids].active')).to_have_text(words,use_inner_text=False)
   if width==390:p.locator('header').dispatch_event('click')
   for dst in p.locator(f'#literal [data-ids="{sid}"]').all():
    dst.dispatch_event(event)
    expect(p.locator('#greek [data-ids].active')).to_have_count(1)
    expect(source).to_have_class(re.compile(r'\bactive\b'))
    if width==390:p.locator('header').dispatch_event('click')
  print(width,'john',1,34,'two literal link fixes',flush=True)
  for row in json.loads(Path(__file__).with_name('nt-variant-spillover-edits.json').read_text()):
   slug,ch,v=(row[k] for k in ('book','chapter','verse'))
   p.goto(f'{BASE}/nt/reader-lab.html#{slug}.{ch}.{v}',wait_until='domcontentloaded')
   label={'1john':'1 John','2john':'2 John','1corinthians':'1 Corinthians',
          '2corinthians':'2 Corinthians'}.get(slug,slug.capitalize())
   expect(p.locator('#reference')).to_contain_text(f'{label} {ch}:{v}',timeout=25000)
   event='click' if width==390 else 'mouseover'
   sid=row['source']['ids'][0]
   orig=p.locator(f'#greek [data-ids="{sid}"]')
   expect(orig).to_have_text(row['source']['text'],timeout=25000)
   for layer,plan in [('#literal',row['literal']),('#english',row.get('direct'))]:
    if plan is None:continue
    orig.dispatch_event(event)
    expected=[t for t in plan['new'] if sid in t['ids']]
    expect(p.locator(layer+' [data-ids].active')).to_have_text([t['text'] for t in expected],use_inner_text=False)
    if width==390:p.locator('header').dispatch_event('click')
    for t in expected:
     key=','.join(t['ids'])
     dst=p.locator(f'{layer} [data-ids="{key}"]').filter(has_text=re.compile('^'+re.escape(t['text'])+'$'))
     for linked in t['ids']:
      source=p.locator(f'#greek [data-ids="{linked}"]')
      source.dispatch_event(event)
      expect(dst).to_have_class(re.compile(r'\bactive\b'))
      if width==390:p.locator('header').dispatch_event('click')
     dst.dispatch_event(event)
     active=p.locator('#greek [data-ids].active')
     expect(active).to_have_count(len(t['ids']))
     assert set(active.evaluate_all("(ts) => ts.map(n => n.dataset.ids)"))==set(t['ids'])
     if width==390:p.locator('header').dispatch_event('click')
   if (slug,ch,v)==('acts',13,33):
    expect(p.locator('#english')).to_contain_text('for our children by raising up Jesus')
    expect(p.locator('#literal')).to_contain_text('to the children of us',use_inner_text=False)
   if (slug,ch,v)==('acts',21,23):
    expect(p.locator('#english')).to_contain_text('a vow of their own.')
   print(width,slug,ch,v,'variant spillover',flush=True)

  last_lookup_url=None
  for label,r,sid,surface,tid,eng,expected_sources,lemma in SWETE_LOOKUP_CASES:
   params=urlencode({'ref':label,'view':'range','reading':'lxx','rangeTradition':'lxx'})
   lookup_url=f'{BASE}/ot/?sample={quote(r)}#{params}'
   if lookup_url!=last_lookup_url:
    p.goto(lookup_url,wait_until='domcontentloaded')
    last_lookup_url=lookup_url
   card=p.locator(f'[data-verse-id="{r}"]:visible').first
   src=card.locator(f'.layer-original button[data-token="{sid}"]')
   dest=card.locator(f'.layer-direct button[data-token="{tid}"]')
   expect(src).to_have_text(surface,timeout=25000)
   expect(dest).to_have_text(eng)
   if width==390: src.tap()
   else: src.dispatch_event('click',{'pointerType':'mouse'})
   expect(dest).to_have_class(re.compile(r'\bactive\b'))
   if width==390: src.tap()
   panel=p.locator('#quickWordInfo')
   expect(panel).to_be_visible()
   if lemma is None:
    expect(panel).to_contain_text('No lexical ID')
    expect(panel).not_to_contain_text('Lemma: κύριος')
    expect(panel.get_by_role('button',name='Find this exact word')).to_be_visible()
    expect(panel.get_by_role('button',name='Find all related forms')).to_have_count(0)
   else:
    expect(panel).to_contain_text('Lemma: '+lemma)
   panel.get_by_role('button',name='Close').dispatch_event('click')
   if width==390: dest.tap()
   else: dest.dispatch_event('click',{'pointerType':'mouse'})
   active=card.locator('.layer-original button.active').evaluate_all("(ts) => ts.map(n => n.dataset.token)")
   assert set(active)==set(expected_sources),(r,active,expected_sources)
   p.locator('header').first.dispatch_event('click')
   print(width,r,surface,eng,'lookup',flush=True)
  last_ot_url=None
  for ref,r,source,target,eng,*layers in OT_GROUP_CASES+CASES:
   layer=layers[0] if layers else 'direct'
   is_lxx=r.startswith('lxx/')
   params=urlencode({'ref':ref,'view':'range' if is_lxx else 'study','reading':'lxx' if is_lxx else 'mt', **({'rangeTradition':'lxx'} if is_lxx else {})})
   url=f'{BASE}/ot/?sample={quote(r)}#{params}'
   if url!=last_ot_url:
    p.goto(url,wait_until='domcontentloaded')
    last_ot_url=url
   card=p.locator(f'[data-verse-id="{r}"]:visible').first
   src=card.locator(f'.layer-original button[data-token="{r}/src/{source}"]')
   dst=card.locator(f'.layer-{layer} button[data-token="{r}/{layer}/{target}"]')
   expect(dst).to_have_text(eng,timeout=25000)
   event='click' if width==390 else 'pointerenter'
   src.dispatch_event(event,{'pointerType':'touch' if width==390 else 'mouse'})
   expect(dst).to_have_class(re.compile(r'\bactive\b'))
   if (r,target) in OT_GROUP_REVERSE:
    expected_targets={r+'/direct/'+slot for (key,slot),ids in OT_GROUP_REVERSE.items() if key==r and ids==OT_GROUP_REVERSE[r,target]}
    actual_targets=card.locator('.layer-direct button.active').evaluate_all("(ts) => ts.map(n => n.dataset.token)")
    assert set(actual_targets)==expected_targets,actual_targets
   if width==390: p.locator('header').first.dispatch_event('click')
   dst.dispatch_event(event,{'pointerType':'touch' if width==390 else 'mouse'})
   expect(src).to_have_class(re.compile(r'\bactive\b'))
   if r.endswith('/Num/5/3') or r=='lxx/swete/Num/26/65':
    expect(card.locator('.layer-direct button.active')).to_have_count(1)
    expect(card.locator('.layer-original button.active')).to_have_count(1)
   exact_new={('mt/wlc/Isa/36/6', '10'): ('23k8D/1', '23k8D/2'), ('mt/wlc/Isa/36/6', '11'): ('23DwY/1', '23DwY/2'), ('mt/wlc/Isa/36/6', '12'): ('23d6q/1', '23d6q/2'), ('mt/wlc/Ezek/20/9', '24'): ('26MMi/1', '26MMi/2'), ('mt/wlc/Ezek/20/9', '25'): ('26TuB/1', '26MMi/3'), ('mt/wlc/Ezek/36/7', '17'): ('26cgf/1', '26cgf/2'), ('mt/wlc/Ezek/36/7', '18'): ('26Kud/1', '26Kud/2')}
   exact_new.update(OT_GROUP_REVERSE)
   if (r,target) in exact_new:
    active=card.locator('.layer-original button.active').evaluate_all("(ts) => ts.map(n => n.dataset.token)")
    assert set(active)=={r+'/src/'+src_id for src_id in exact_new[r,target]},active
    if (r,target) in OT_GROUP_REVERSE:
     actual_targets=card.locator('.layer-direct button.active').evaluate_all("(ts) => ts.map(n => n.dataset.token)")
     assert set(actual_targets)==expected_targets,actual_targets
    else:
     expect(card.locator('.layer-direct button.active')).to_have_count(1)
   additions={('mt/wlc/1Kgs/17/1', '26'): (['11kYz/1', '11kYz/2'], [26]), ('mt/wlc/1Kgs/17/1', '27'): (['11ya6/1', '11kYz/3'], [27]), ('mt/wlc/1Kgs/18/15', '11'): (['11Wsa/1', '11Wsa/2'], [11]), ('mt/wlc/1Kgs/18/15', '12'): (['11yvt/1', '11Wsa/3'], [12]), ('mt/wlc/2Kgs/3/14', '11'): (['12Qq3/1', '12Qq3/2'], [11]), ('mt/wlc/2Kgs/3/14', '12'): (['12Y6k/1', '12Qq3/3'], [12]), ('mt/wlc/2Kgs/5/16', '9'): (['12w3o/1', '12w3o/2'], [9]), ('mt/wlc/2Kgs/5/16', '10'): (['12orY/1', '12w3o/3'], [10]), ('mt/wlc/Ps/77/8', '8'): (['19qun/2', '195kJ/1'], [8]), ('mt/wlc/Ps/77/8', '9'): (['19ezp/1', '19ezp/2'], [9, 10]), ('lxx/swete/Ps/76/8', '8'): (['8/1', '9/1'], [8]), ('lxx/swete/Ps/76/8', '9'): (['10/1', '11/1'], [9, 10]), ('lxx/swete/Ps/77/68', '11'): (['6/1', '7/1'], [11]), ('lxx/swete/Ps/77/68', '12'): (['8/1', '9/1'], [12]), ('lxx/swete/Josh/8/20', '8'): (['6/1', '7/1', '8/1'], [8]), ('lxx/swete/Josh/8/20', '9'): (['9/1'], [9]), ('lxx/swete/Judg/17/10', '39'): (['31/1'], [39]), ('lxx/swete/Judg/17/10', '40'): (['28/1', '29/1', '30/1'], [40, 41]), ('mt/wlc/1Kgs/9/7', '32'): (['11gS3/1', '11gS3/2', '11WLs/1'], [32, 33]), ('mt/wlc/1Kgs/9/7', '34'): (['11WLs/2'], [34]), ('mt/wlc/2Kgs/17/18', '13'): (['12KFH/1', '12KFH/2'], [13]), ('mt/wlc/2Kgs/17/18', '14'): (['128ey/2'], [14]), ('mt/wlc/2Kgs/17/18', '15'): (['128ey/1'], [15]), ('mt/wlc/1Chr/29/12', '8'): (['13bQJ/1', '13bQJ/2', '13bQJ/3'], [8, 9]), ('mt/wlc/1Chr/29/12', '10'): (['13bQJ/4'], [10]), ('mt/wlc/2Chr/6/16', '37'): (['14wfG/1', '14wfG/2', '14wfG/3'], [37, 38]), ('mt/wlc/2Chr/6/16', '39'): (['14wfG/4'], [39]), ('mt/wlc/2Chr/7/20', '29'): (['14u7g/1', '14u7g/2'], [29]), ('mt/wlc/2Chr/7/20', '30'): (['14F46/2'], [30]), ('mt/wlc/2Chr/7/20', '31'): (['14F46/1'], [31]), ('mt/wlc/Isa/57/16', '21'): (['23GiU/1', '23GiU/2', '23GiU/3'], [21]), ('mt/wlc/Isa/57/16', '22'): (['23GiU/4'], [22]), ('mt/wlc/Jer/7/15', '7'): (['24PbF/1', '24PbF/2', '24suR/1'], [7, 8]), ('mt/wlc/Jer/7/15', '9'): (['24suR/2'], [9])}
   if (r,target) in additions and layer=='direct':
    expected,targets=additions[r,target]
    actual=card.locator('.layer-original button.active').evaluate_all("(ts) => ts.map(n => n.dataset.token)")
    assert set(actual)=={r+'/src/'+i for i in expected},actual
    actual=card.locator('.layer-direct button.active').evaluate_all("(ts) => ts.map(n => n.dataset.token)")
    assert set(actual)=={r+'/direct/'+str(i) for i in targets},actual
   if r=='mt/wlc/2Kgs/17/18':
    expect(card.locator('.layer-direct')).to_contain_text('from his presence')
    expect(card.locator('.layer-literal')).to_contain_text('face of him')
   if r=='lxx/swete/Isa/36/6':
    expected={'7':{'11/1'},'8':{'9/1','10/1'},'9':{'7/1','8/1'},'10':{'5/1','6/1'}}[target]
    active=card.locator('.layer-original button.active').evaluate_all("(ts) => ts.map(n => n.dataset.token)")
    assert set(active)=={r+'/src/'+sid for sid in expected},active
    expect(card.locator('.layer-direct button.active')).to_have_count(1)
   if r=='lxx/swete/Isa/40/10':
    expect(card.locator('.layer-original button.active')).to_have_count(1)
    expect(card.locator('.layer-direct button.active')).to_have_count(1)
   if r=='mt/wlc/1Sam/20/25':
    expect(card.locator('.layer-direct')).to_contain_text('beside the wall seat')
   if r=='mt/wlc/Gen/2/4':
    expect(card.locator('.layer-direct')).to_contain_text('Yahweh God')
    expect(card.locator('.layer-direct')).not_to_contain_text('the Yahweh')
   if r=='mt/wlc/1Sam/1/11':
    expect(card.locator('.layer-literal')).to_contain_text('Yahweh of hosts')
   if r=='mt/wlc/Isa/12/2':
    expect(card.locator('.layer-direct')).to_contain_text('Yah Yahweh')
   if r in ('mt/wlc/Isa/47/1','mt/wlc/Isa/47/5'):
    pronoun='28' if r.endswith('/1') else '14'
    expect(card.locator(f'.layer-direct button[data-token="{r}/direct/{pronoun}"]')).not_to_have_class(re.compile(r'\bactive\b'))
   if '/Ezek/11/20' in r:
    expect(card.locator('.layer-direct')).to_contain_text('they will be my people')
   for supplied_id,phrase in {('mt/wlc/Gen/26/18','39'): [('36','by the same names')], ('mt/wlc/2Kgs/9/2','43'): [('41','an inner room')]}.get((r,target),[]):
    expect(card.locator('.layer-direct')).to_contain_text(phrase)
    expect(card.locator(f'.layer-direct button[data-token="{r}/direct/{supplied_id}"]')).to_have_count(0)
   if r=='mt/wlc/Lev/22/4' and target=='9':
    expect(card.locator('.layer-direct')).to_contain_text('Aaron, who is affected by scale disease or discharging shall not eat')
    expect(card.locator('.layer-literal')).to_contain_text('and he affected')
   print(width,r,source,target,flush=True)
  p.close()
 b.close()
