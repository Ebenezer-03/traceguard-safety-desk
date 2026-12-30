import { Ajv2020 } from "ajv/dist/2020.js";
import formats from "ajv-formats";
import request from "./contracts/review-request.schema.json" with { type: "json" };
import response from "./contracts/review-response.schema.json" with { type: "json" };
import receipt from "./contracts/execution-receipt.schema.json" with { type: "json" };

const validator = new Ajv2020({ ownProperties: true });
formats(validator);
export const validPacket = validator.compile(request);
export const validDecision = validator.compile(response);
export const validReceipt = validator.compile(receipt);
