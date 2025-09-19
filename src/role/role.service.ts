import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Role } from './entities/role.entity';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';

@Injectable()
export class RoleService {
  constructor(@InjectModel(Role) private readonly roleModel: typeof Role) {}

  async createRole(dto: CreateRoleDto) {
      return "Creates a new role";
  }

  async updateRole(id: string, dto: UpdateRoleDto) {
      return "Updates a role";
  }

  async findByTitle(title: string) {  
    return "Finds by title";
  }

  async findOne(args: any) {
    const role: any = await this.roleModel.findOne(args);
    return role;
  }
}
