import { Router, type IRouter } from "express";
import healthRouter from "./health";
import smtpRouter from "./smtp";
import emailRouter from "./email";
import sendEmailRouter from "./sendEmail";

const router: IRouter = Router();

router.use(healthRouter);
router.use(smtpRouter);
router.use(emailRouter);
router.use(sendEmailRouter);

export default router;
