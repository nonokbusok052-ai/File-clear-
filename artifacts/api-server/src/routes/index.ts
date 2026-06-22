import { Router, type IRouter } from "express";
import healthRouter from "./health";
import smtpRouter from "./smtp";
import emailRouter from "./email";
import sendEmailRouter from "./sendEmail";
import settingsRouter from "./settings";
import trackRouter from "./track";
import notificationsRouter from "./notifications";
import emailDetailRouter from "./emailDetail";
import simulateOpenRouter from "./simulateOpen";

const router: IRouter = Router();

router.use(healthRouter);
router.use(smtpRouter);
router.use(emailRouter);
router.use(sendEmailRouter);
router.use(settingsRouter);
router.use(trackRouter);
router.use(notificationsRouter);
router.use(emailDetailRouter);
router.use(simulateOpenRouter);

export default router;
