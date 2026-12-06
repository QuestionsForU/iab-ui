import validateFormFields from './formValidation';
import { lisModuleDefinitions } from '../app/schema/lisModuleDefinitions';

describe('validateFormFields', () => {
    it('returns required-field errors for missing values', () => {
        expect(validateFormFields({}, [
            { field: 'name', type: 'text', required: true },
        ])).toEqual({ name: 'Required field.' });
    });

    it('validates email and phone fields', () => {
        expect(validateFormFields({
            email: 'not-an-email',
            phone: '9876543210',
        }, [
            { field: 'email', type: 'email' },
            { field: 'phone', type: 'phone' },
        ])).toEqual({
            email: 'Invalid email address.',
            phone: 'Enter a valid 10-digit phone number.',
        });
    });

    it('validates fields nested inside areas', () => {
        expect(validateFormFields({}, [{
            type: 'area',
            fields: [{ field: 'email', type: 'email', required: true }],
        }])).toEqual({ email: 'Required field.' });
    });

    it('requires doctor designation only when the doctor role is selected', () => {
        const fields = [{ field: 'doctorDesignation', type: 'textarea', required: true, showWhenRole: 'Doctor' }];

        expect(validateFormFields({ roles: [{ name: 'Admin' }] }, fields)).toEqual({});
        expect(validateFormFields({ roles: [{ name: 'Doctor' }] }, fields)).toEqual({
            doctorDesignation: 'Required field.',
        });
        expect(validateFormFields({
            roles: [{ name: 'Doctor' }],
            doctorDesignation: 'Consultant Pathologist',
        }, fields)).toEqual({});
    });

    it('returns no errors for valid optional values', () => {
        expect(validateFormFields({
            email: 'user@example.com',
            phone: '+1 1234567890',
        }, [
            { field: 'email', type: 'email' },
            { field: 'phone', type: 'phone' },
        ])).toEqual({});
    });

    it('uses a specimen dropdown for his test specimen name', () => {
        const hisTestModule = lisModuleDefinitions.find((module) => module.module === 'hisTest');
        const specimenField = hisTestModule.fields.find((field) => field.field === 'hisSpecimenName');

        expect(specimenField).toMatchObject({
            type: 'lookup',
            schema: {
                module: 'specimen',
                displayField: 'specimenName',
                valueField: 'specimenName',
            },
        });
    });
});
